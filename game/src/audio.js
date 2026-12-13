// audio.js — procedural WebAudio: cast whoosh, plip, bite bell, reel clicks,
// line snap, catch jingles by rarity, and a soft ambient water bed. No assets.

let ctx = null, master = null, muted = false, ambientOn = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startAmbient();
  } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.05);
}
function noise(dur, vol, filterFreq, type = 'lowpass', delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

export const sfx = {
  cast: () => noise(0.35, 0.12, 1800, 'bandpass'),
  plip: () => { tone(620, 0.16, 'sine', 0.18, 240); noise(0.12, 0.06, 900); },
  bite: () => { tone(1180, 0.12, 'triangle', 0.22); tone(1560, 0.18, 'triangle', 0.2, null, 0.09); },
  hook: () => { noise(0.2, 0.16, 700); tone(300, 0.2, 'square', 0.06, 520); },
  reelClick: () => tone(1900 + Math.random() * 600, 0.03, 'square', 0.035),
  surge: () => noise(0.4, 0.1, 500),
  snap: () => { tone(1400, 0.25, 'sawtooth', 0.16, 180); noise(0.2, 0.14, 2400, 'highpass'); },
  splash: () => noise(0.3, 0.14, 800),
  coin: () => { tone(1320, 0.09, 'square', 0.1); tone(1760, 0.16, 'square', 0.1, null, 0.07); },
  release: () => { tone(520, 0.3, 'sine', 0.14, 880); noise(0.25, 0.05, 700); },
  buy: () => { sfx.coin(); tone(880, 0.2, 'triangle', 0.14, null, 0.14); },
  deny: () => tone(180, 0.18, 'square', 0.1, 140),
  jingle(rarity) {
    const base = [523, 587, 659, 784, 1046][rarity] || 523;
    const notes = rarity >= 3 ? [1, 1.25, 1.5, 2, 2.5] : [1, 1.25, 1.5];
    notes.forEach((m, i) => tone(base * m, 0.34, 'triangle', 0.18, null, i * 0.11));
    if (rarity >= 4) [1, 1.5, 2].forEach((m, i) => tone(262 * m, 0.9, 'sine', 0.12, null, i * 0.05));
  },
};

function startAmbient() {
  if (!ctx || ambientOn) return;
  ambientOn = true;
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; data[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.055;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.028;
  lfo.connect(lfoGain); lfoGain.connect(g.gain);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(); lfo.start();
}
