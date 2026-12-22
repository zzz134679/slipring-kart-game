// SLIPRING KART — synthesized audio: engine hum, ring chimes that climb
// with the combo, drift sparks, item jingles, countdown and fanfare.
// No audio files; everything is WebAudio oscillators and noise.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Engine: two detuned saws through a lowpass, pitch follows speed.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const sub = ctx.createOscillator();
  sub.type = 'square';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 900;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engineOsc.connect(filter); sub.connect(filter);
  filter.connect(engineGain); engineGain.connect(master);
  engineOsc.start(); sub.start();
  engineOsc._sub = sub;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

export function engine(speedPercent, boosting, running) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const base = 55 + speedPercent * (boosting ? 210 : 165);
  engineOsc.frequency.setTargetAtTime(base, t, 0.05);
  engineOsc._sub.frequency.setTargetAtTime(base * 0.5 + 2, t, 0.05);
  engineGain.gain.setTargetAtTime(running ? 0.045 + speedPercent * 0.05 : 0, t, 0.08);
}

function tone(freq, dur, type = 'sine', vol = 0.22, delay = 0, slideTo = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.18, delay = 0, freq = 1400) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.42 : 0.16, 'square', 0.16); },
  // The signature: a rising arpeggio, one step higher per combo link.
  slipring(combo) {
    const base = 660 * Math.pow(1.122, Math.min(combo, 8));
    tone(base, 0.16, 'sine', 0.26);
    tone(base * 1.335, 0.18, 'sine', 0.26, 0.06);
    tone(base * 2, 0.3, 'triangle', 0.3, 0.12);
    noise(0.35, 0.12, 0, 2400);
  },
  nearRing() { tone(1180, 0.09, 'sine', 0.08); },
  driftTier(tier) { tone(tier > 1 ? 1560 : 1040, 0.14, 'triangle', 0.18); },
  boost() { noise(0.5, 0.2, 0, 900); tone(220, 0.45, 'sawtooth', 0.08, 0, 660); },
  itemBox() { tone(784, 0.1, 'square', 0.12); tone(1175, 0.16, 'square', 0.12, 0.08); },
  coin() { tone(1568, 0.09, 'sine', 0.14); tone(2093, 0.16, 'sine', 0.12, 0.05); },
  inkHit() { noise(0.3, 0.22, 0, 500); tone(180, 0.3, 'sine', 0.2, 0, 70); },
  shield() { tone(520, 0.25, 'triangle', 0.18, 0, 1040); },
  spin() { tone(700, 0.55, 'sawtooth', 0.12, 0, 140); },
  bump() { noise(0.12, 0.2, 0, 300); },
  lap(final) {
    tone(659, 0.14, 'square', 0.14); tone(880, 0.14, 'square', 0.14, 0.12);
    if (final) tone(1318, 0.3, 'square', 0.16, 0.24);
  },
  overtake() { tone(988, 0.1, 'triangle', 0.14); tone(1318, 0.16, 'triangle', 0.14, 0.07); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      tone(f, 0.34, 'triangle', 0.22, i * 0.16));
  },
};
