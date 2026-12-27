'use strict';
// A safety net for the desktop buttons. Their window lies on the desktop, where Windows (or another program's
// invisible window) can take a click before it arrives. This watches the mouse only while it is over the buttons.
const DESKTOP = new Set(['Progman', 'WorkerW', 'SHELLDLL_DefView', 'SysListView32']);
// Windows 11 leaves this one lying over the desktop, invisible, after Alt + Tab or Task View. While those are open it is in front.
const LEFTOVER = 'XamlExplorerHostIslandWindow';
function connect(koffi) {
  const u = koffi.load('user32.dll'); koffi.struct('LP_POINT', { x: 'int32_t', y: 'int32_t' });
  const at = u.func('int __stdcall GetCursorPos(_Out_ LP_POINT *p)'), under = u.func('intptr_t __stdcall WindowFromPoint(LP_POINT p)'), root = u.func('intptr_t __stdcall GetAncestor(intptr_t h, uint32_t f)'), key = u.func('int16_t __stdcall GetAsyncKeyState(int k)'), cls = u.func('int __stdcall GetClassNameW(intptr_t h, _Out_ uint8_t *buf, int n)'), metric = u.func('int __stdcall GetSystemMetrics(int i)'), front = u.func('intptr_t __stdcall GetForegroundWindow()'), buf = Buffer.alloc(512); let taps = 0;
  return {
    // The main button, also when left and right are swapped. Bit 0 says that it was pressed since the last look,
    // which catches a tap on a touchpad that is already over again. Looking clears it, so the taps are counted for everyone.
    down: () => { const k = key(metric(23) ? 2 : 1); if (k & 1) taps++; return { held: (k & 0x8000) !== 0, taps }; },
    under: () => { const p = {}; if (!at(p)) return { hwnd: 0, cls: '' }; const h = Number(root(under(p), 2)); return { hwnd: h, cls: buf.toString('utf16le', 0, cls(h, buf, 256) * 2), front: Number(front()) === h }; },
  };
}
/** Notices presses over the buttons that never arrived, and delivers them. */
class Press {
  constructor({ api, cursor, box, mine, deliver, log = () => {}, later = setTimeout, now = Date.now }) { Object.assign(this, { api, cursor, box, mine, deliver, log, later, now }); this.was = null; this.heard = 0; this.told = ''; }
  /** The buttons received a press themselves. */
  hear() { this.heard = this.now(); if (this.saved && this.heard - this.saved < 2000) this.log('desktop press', `arrived ${this.heard - this.saved} ms late`); this.saved = 0; if (!this.fine) { this.fine = true; this.log('desktop press', 'arrives normally'); } }
  /** Look once. Returns how many milliseconds to wait before looking again. */
  look() {
    const b = this.box(); if (!b) { this.was = null; this.near = false; return 300; }
    const p = this.cursor(), x = p.x - b.x, y = p.y - b.y, { held, taps } = this.api.down(), tapped = taps !== this.taps; this.taps = taps;
    if (x < 0 || y < 0 || x >= b.width || y >= b.height) { this.was = null; this.near = Math.max(-x, x - b.width, -y, y - b.height) < 160; return this.near ? 30 : 90; }
    // Just arrived: a button that is still down is a drag from outside, and a tap only counts when the mouse was close a moment ago.
    if (this.was === null ? tapped && !held && this.near : (held || tapped) && !this.was) this.pressed(x, y);
    this.was = held; return 12;
  }
  pressed(x, y) {
    const t = this.now(), w = this.api.under(), ours = this.mine(w.hwnd);
    this.later(() => {
      if (this.heard >= t - 40) return;                          // it arrived normally
      if (ours || DESKTOP.has(w.cls) || (w.cls === LEFTOVER && !w.front)) { this.deliver(x, y); this.saved = this.now(); this.told = ''; this.log('desktop press', `rescued, taken by ${ours || w.cls}`); return; }
      if (this.told !== w.cls) { this.told = w.cls; this.log('desktop press', `belongs to another window: ${w.cls}`); }   // an app is in front: leave it alone
    }, 110);
  }
}
/**
 * Windows 11 slows down programs without an open window: their timers get coarse, and the look at the mouse comes too late.
 * Limelight lives on the desktop, so it asks not to be treated as asleep.
 */
function stayAwake(koffi) {
  const k = koffi.load('kernel32.dll'), STATE = koffi.struct('LP_THROTTLE', { version: 'uint32_t', control: 'uint32_t', state: 'uint32_t' });
  const ok = k.func('int __stdcall SetProcessInformation(intptr_t p, int what, LP_THROTTLE *s, uint32_t n)')(k.func('intptr_t __stdcall GetCurrentProcess()')(), 4, { version: 1, control: 1 | 4, state: 0 }, koffi.sizeof(STATE));
  koffi.load('winmm.dll').func('uint32_t __stdcall timeBeginPeriod(uint32_t ms)')(8); return !!ok;
}
module.exports = { connect, Press, stayAwake };
