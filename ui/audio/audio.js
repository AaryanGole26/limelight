// Listens to what the PC is playing (not the microphone) and reports beats and loudness.
let ears = null, bins = null, tops = null; const BANDS = 32;
/** Loudness of 32 bands from low to high notes, 0 to 255. Like the beat, it is worked out here and never stored. */
function bands() {
  if (!ears) return null; ears.getFloatFrequencyData(bins); const hz = ctx.sampleRate / ears.fftSize, out = [];
  for (let i = 0; i < BANDS; i++) { const from = 40 * 350 ** (i / BANDS), to = 40 * 350 ** ((i + 1) / BANDS), a = Math.max(1, Math.floor(from / hz)), b = Math.max(a + 1, Math.ceil(to / hz)); let top = -120; for (let k = a; k < b && k < bins.length; k++) top = Math.max(top, bins[k]); top += (i / BANDS) * 14; tops[i] = Math.max(top, tops[i] - 0.12, -72); out.push(Math.round(255 * Math.min(1, Math.max(0, (top - tops[i] + 34) / 34) ** 1.35))); }
  return out;
}
let ctx = null, stream = null, want = false, busy = false, fake = null;
const say = (ok, note) => limelight.send('sound', { ok, note });
function stop() {
  clearInterval(fake); fake = null;
  stream?.getTracks().forEach((t) => t.stop()); stream = null;
  ctx?.close().catch(() => {}); ctx = ears = null;
}
async function start() {
  stream = await navigator.mediaDevices.getDisplayMedia({ video: { width: 2, height: 2, frameRate: 1 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  stream.getVideoTracks().forEach((t) => { t.stop(); stream.removeTrack(t); });
  const track = stream.getAudioTracks()[0]; if (!track) throw new Error('Windows gave no sound to listen to');
  track.addEventListener('ended', () => { stop(); say(false, 'The sound device changed'); setTimeout(() => want && window.listen(true, 'pc'), 1500); });
  ctx = new AudioContext({ latencyHint: 'interactive' });
  await ctx.audioWorklet.addModule('beat-worklet.js');
  const node = new AudioWorkletNode(ctx, 'beat', { numberOfInputs: 1, numberOfOutputs: 0 });
  node.port.onmessage = (e) => limelight.send('beat', { level: e.data.level, beat: e.data.beat, bands: bands() });
  const from = ctx.createMediaStreamSource(stream); from.connect(node); ears = ctx.createAnalyser(); ears.fftSize = 4096; ears.smoothingTimeConstant = 0.35; bins = new Float32Array(ears.frequencyBinCount); tops = new Float32Array(BANDS).fill(-72); from.connect(ears); await ctx.resume();
}
window.listen = async (on, mode) => {
  want = on;
  if (mode === 'pretend') { if (on && !fake) { stop(); let n = 0; fake = setInterval(() => { const k = n++ % 10; limelight.send('beat', { level: 0.75 * Math.exp(-k * 0.16) + 0.15, beat: k === 0 ? 0.8 : 0, bands: Array.from({ length: BANDS }, (_, i) => Math.round(255 * Math.max(0, (i < 7 ? Math.exp(-k * 0.2) * (1 - i * 0.06) : 0.62 * Math.exp(-(((i - 15 - 7 * Math.sin(n * 0.05)) / 6) ** 2)) + 0.32 * Math.exp(-((k + 5) % 10) * 0.35) * (i > 20)) * (0.8 + 0.2 * Math.sin(i * 2.1 + n * 0.7))))) }); }, 50); } else if (!on) stop(); return; }
  if (fake) stop();
  if (busy) return; if (!on) { if (ctx) stop(); return; } if (ctx) return;
  busy = true;
  try { await start(); say(true, 'Listening to this PC'); } catch (e) { stop(); say(false, String(e.message || e)); if (want) setTimeout(() => want && !ctx && window.listen(true, 'pc'), 10000); }
  busy = false; if (!want) stop();
};
