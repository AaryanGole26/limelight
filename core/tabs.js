'use strict';
// Reads the titles of open browser windows. A browser tells Windows which song plays, but not which site it is on.
function connect(koffi) {
  const u = koffi.load('user32.dll');
  const find = u.func('intptr_t __stdcall FindWindowExW(intptr_t p, intptr_t after, str16 cls, str16 t)'), shown = u.func('int __stdcall IsWindowVisible(intptr_t h)'), text = u.func('int __stdcall GetWindowTextW(intptr_t h, _Out_ uint16_t *b, int n)');
  const buf = Buffer.alloc(1024);
  return () => { const out = []; for (const cls of ['Chrome_WidgetWin_1', 'MozillaWindowClass']) for (let h = Number(find(0, 0, cls, null)), n = 0; h && n < 300; h = Number(find(0, h, cls, null)), n++) { if (!shown(h)) continue; const k = text(h, buf, 512); if (k > 0) out.push(buf.toString('utf16le', 0, k * 2)); } return out; };
}
module.exports = { connect };
