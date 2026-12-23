'use strict';
// Pauses Windows' own screensaver while Limelight's is in charge. The change is only for this session:
// it isn't saved to the Windows profile, and it is undone when Limelight lets go or quits.
const fs = require('fs');
function connect(koffi) {
  const u = koffi.load('user32.dll'), get = u.func('int __stdcall SystemParametersInfoW(uint32_t a, uint32_t b, _Out_ int *p, uint32_t f)'), set = u.func('int __stdcall SystemParametersInfoW(uint32_t a, uint32_t b, void *p, uint32_t f)');
  return { active: () => { const r = [0]; return !!get(0x10, 0, r, 0) && !!r[0]; }, set: (on) => !!set(0x11, on ? 1 : 0, null, 0) };
}
class WinSaver {
  /** marker: a small file that says "switch it back on", in case Limelight is closed by force. */
  constructor({ api, marker, log = () => {} }) { Object.assign(this, { api, marker, log }); this.held = false; if (fs.existsSync(marker)) { api.set(true); fs.rmSync(marker, { force: true }); } }
  hold(want) {
    if (want === this.held) return; this.held = want;
    if (want) { if (!this.api.active()) return; fs.writeFileSync(this.marker, ''); this.log('windows screensaver', this.api.set(false) ? 'paused' : 'could not be paused'); }
    else if (fs.existsSync(this.marker)) { this.api.set(true); fs.rmSync(this.marker, { force: true }); this.log('windows screensaver', 'back on'); }
  }
}
module.exports = { connect, WinSaver };
