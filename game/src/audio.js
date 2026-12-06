// All sound is synthesized with WebAudio — no audio files, no network.
// Rain is looped filtered noise, thunder is a low swell, and every click,
// solved puzzle and lit lamp has its own small voice.
let ctx = null;
let rainGain = null;
let master = null;
let muted = false;

/** Start the audio graph on the first user gesture (browsers demand one). */
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startRain();
  } catch {
    ctx = null;
  }
}

export function setMuted(value) {
  muted = value;
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.05);
}

/** A loop of white noise through a low-pass filter: rain on a tin roof. */
function startRain() {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  rainGain = ctx.createGain();
  rainGain.gain.value = 0.05;
  source.connect(filter);
  filter.connect(rainGain);
  rainGain.connect(master);
  source.start();
}

/** A short sine blip for clicks and footsteps. */
export function blip(freq = 660, seconds = 0.06, volume = 0.12) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

/** A rising two-note chime when a puzzle step lands. */
export function chime() {
  if (!ctx || muted) return;
  [523.25, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const at = ctx.currentTime + i * 0.12;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.7);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + 0.8);
  });
}

/** A low rumble that swells and fades: distant thunder. */
export function thunder() {
  if (!ctx || muted) return;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(400, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 1.8);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.35, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
}

/** The whoosh of the lamp catching: noise sweeping up through a band-pass. */
export function ignite() {
  if (!ctx || muted) return;
  const length = ctx.sampleRate * 1.2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(300, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 1);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const at = ctx.currentTime + 0.5 + i * 0.15;
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    og.gain.setValueAtTime(0.0001, at);
    og.gain.exponentialRampToValueAtTime(0.15, at + 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
    osc.connect(og);
    og.connect(master);
    osc.start(at);
    osc.stop(at + 1);
  });
}
