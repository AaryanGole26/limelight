// Listens to what the PC is playing (not the microphone) and reports beats and loudness.
let ctx = null, stream = null, want = false, busy = false, fake = null;
const say = (ok, note) => limelight.send('sound', { ok, note });
function stop() {
  clearInterval(fake); fake = null;
  stream?.getTracks().forEach((t) => t.stop()); stream = null;
  ctx?.close().catch(() => {}); ctx = null;
}
async function start() {
  stream = await navigator.mediaDevices.getDisplayMedia({ video: { width: 2, height: 2, frameRate: 1 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  stream.getVideoTracks().forEach((t) => { t.stop(); stream.removeTrack(t); });
  const track = stream.getAudioTracks()[0]; if (!track) throw new Error('Windows gave no sound to listen to');
  track.addEventListener('ended', () => { stop(); say(false, 'The sound device changed'); setTimeout(() => want && window.listen(true, 'pc'), 1500); });
  ctx = new AudioContext({ latencyHint: 'interactive' });
  await ctx.audioWorklet.addModule('beat-worklet.js');
  const node = new AudioWorkletNode(ctx, 'beat', { numberOfInputs: 1, numberOfOutputs: 0 });
  node.port.onmessage = (e) => limelight.send('beat', { level: e.data.level, beat: e.data.beat });
  ctx.createMediaStreamSource(stream).connect(node); await ctx.resume();
}
window.listen = async (on, mode) => {
  want = on;
  if (mode === 'pretend') { if (on && !fake) { stop(); let n = 0; fake = setInterval(() => { const k = n++ % 10; limelight.send('beat', { level: 0.75 * Math.exp(-k * 0.16) + 0.15, beat: k === 0 ? 0.8 : 0 }); }, 50); } else if (!on) stop(); return; }
  if (fake) stop();
  if (busy) return; if (!on) { if (ctx) stop(); return; } if (ctx) return;
  busy = true;
  try { await start(); say(true, 'Listening to this PC'); } catch (e) { stop(); say(false, String(e.message || e)); if (want) setTimeout(() => want && !ctx && window.listen(true, 'pc'), 10000); }
  busy = false; if (!want) stop();
};
