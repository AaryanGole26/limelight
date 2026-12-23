'use strict';
// A safety net for the desktop buttons. Their window lies on the desktop, where Windows (or another program's
// invisible window) can take a click before it arrives. This watches the mouse only while it is over the buttons.
const DESKTOP = new Set(['Progman', 'WorkerW', 'SHELLDLL_DefView', 'SysListView32']);
function connect(koffi) {
  const u = koffi.load('user32.dll'); koffi.struct('LP_POINT', { x: 'int32_t', y: 'int32_t' });
  const at = u.func('int __stdcall GetCursorPos(_Out_ LP_POINT *p)'), under = u.func('intptr_t __stdcall WindowFromPoint(LP_POINT p)'), root = u.func('intptr_t __stdcall GetAncestor(intptr_t h, uint32_t f)'), key = u.func('int16_t __stdcall GetAsyncKeyState(int k)'), cls = u.func('int __stdcall GetClassNameW(intptr_t h, _Out_ uint8_t *buf, int n)'), metric = u.func('int __stdcall GetSystemMetrics(int i)'), buf = Buffer.alloc(512);
  return {
    down: () => (key(metric(23) ? 2 : 1) & 0x8000) !== 0,        // the main button, also when left and right are swapped
    under: () => { const p = {}; if (!at(p)) return { hwnd: 0, cls: '' }; const h = Number(root(under(p), 2)); return { hwnd: h, cls: buf.toString('utf16le', 0, cls(h, buf, 256) * 2) }; },
  };
}
/** Notices presses over the buttons that never arrived, and delivers them. */
class Press {
  constructor({ api, cursor, box, mine, deliver, log = () => {}, later = setTimeout, now = Date.now }) { Object.assign(this, { api, cursor, box, mine, deliver, log, later, now }); this.was = true; this.heard = 0; this.told = ''; }
  /** The buttons received a press themselves. */
  hear() { this.heard = this.now(); if (!this.fine) { this.fine = true; this.log('desktop press', 'arrives normally'); } }
  /** Look once. Returns how many milliseconds to wait before looking again. */
  look() {
    const b = this.box(); if (!b) { this.was = true; return 400; }
    const p = this.cursor(), x = p.x - b.x, y = p.y - b.y; if (x < 0 || y < 0 || x >= b.width || y >= b.height) { this.was = true; return 120; }
    const down = this.api.down(); if (down && !this.was) this.pressed(x, y); this.was = down; return 16;
  }
  pressed(x, y) {
    const t = this.now(), w = this.api.under(), ours = this.mine(w.hwnd);
    this.later(() => {
      if (this.heard >= t - 40) return;                          // it arrived normally
      if (ours || DESKTOP.has(w.cls)) { this.deliver(x, y); this.log('desktop press', `rescued, taken by ${ours ? 'our own window' : w.cls}`); return; }
      if (this.told !== w.cls) { this.told = w.cls; this.log('desktop press', `belongs to another window: ${w.cls}`); }   // an app is in front: leave it alone
    }, 110);
  }
}
module.exports = { connect, Press };
