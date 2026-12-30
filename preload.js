'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const IN = ['settings', 'song', 'clock', 'words', 'sound', 'link', 'displays', 'beat', 'pointer', 'place', 'wall', 'notice', 'cast', 'press', 'output'];
const OUT = ['change', 'transport', 'demo', 'again', 'saver', 'ready', 'player', 'open-log', 'beat', 'sound', 'panel', 'saver-off', 'saver-busy', 'float-move', 'float-close', 'cast', 'cast-find', 'cast-mode', 'touch', 'volume', 'mute', 'output', 'bluetooth', 'side'];
contextBridge.exposeInMainWorld('limelight', {
  everything: () => ipcRenderer.invoke('everything'),
  on: (ch, fn) => { if (IN.includes(ch)) ipcRenderer.on(ch, (_e, d) => fn(d)); },
  send: (ch, d) => { if (OUT.includes(ch)) ipcRenderer.send(ch, d); },
});
