'use strict';
// Play, pause and skip use the same signals as the media keys on a keyboard.
const KEYS = { toggle: 0xb3, next: 0xb0, previous: 0xb1 };
let press = null;
function send(name) {
  const vk = KEYS[name];
  if (!vk || process.platform !== 'win32') return false;
  if (!press) {
    const koffi = require('koffi');
    press = koffi.load('user32.dll').func('void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t flags, uintptr_t extra)');
  }
  press(vk, 0, 1, 0);
  press(vk, 0, 1 | 2, 0);
  return true;
}
module.exports = { send };
