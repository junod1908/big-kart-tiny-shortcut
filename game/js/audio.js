const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createAudio() {
  return { ctx: null, master: null, muted: false, engine: null, noiseBuffer: null };
}

export function ensureAudio(audio) {
  if (!audio) return null;
  try {
    if (!audio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.9;
      audio.master.connect(audio.ctx.destination);
    }
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  } catch (e) {
    return null;
  }
}

export function toggleMute(audio) {
  if (!audio) return false;
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.9;
  if (audio.engine && audio.engine.gain) {
    audio.engine.gain.gain.setTargetAtTime(audio.muted ? 0 : 0.025, audio.ctx.currentTime, 0.03);
  }
  return audio.muted;
}

function getNoiseBuffer(audio) {
  if (audio.noiseBuffer) return audio.noiseBuffer;
  const ctx = audio.ctx;
  const len = Math.floor(ctx.sampleRate * 0.5);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  audio.noiseBuffer = buf;
  return buf;
}

function tone(audio, freq, dur, type = 'sine', vol = 0.1, slideTo = null, delay = 0) {
  const ctx = audio.ctx;
  if (!ctx || !audio.master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (slideTo != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(audio, dur, vol = 0.1, filterFreq = 1200, delay = 0, type = 'lowpass') {
  const ctx = audio.ctx;
  if (!ctx || !audio.master) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(audio);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(audio.master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export function playSfx(audio, name) {
  if (!audio || !audio.ctx) return;
  if (!audio || audio.muted) return;
  const ctx = ensureAudio(audio);
  if (!ctx) return;
  try {
    switch (name) {
      case 'count':
        tone(audio, 520, 0.09, 'square', 0.12);
        break;
      case 'go':
        tone(audio, 880, 0.28, 'sawtooth', 0.16, 1320);
        noise(audio, 0.12, 0.06, 2200);
        break;
      case 'pickup':
        tone(audio, 660, 0.08, 'triangle', 0.12);
        tone(audio, 990, 0.12, 'triangle', 0.12, null, 0.07);
        break;
      case 'roulette':
        for (let i = 0; i < 5; i++) tone(audio, 300 + i * 90, 0.035, 'square', 0.06, null, i * 0.045);
        break;
      case 'grow':
        tone(audio, 180, 0.38, 'sawtooth', 0.14, 560);
        noise(audio, 0.2, 0.04, 500);
        break;
      case 'shrink':
        tone(audio, 760, 0.32, 'triangle', 0.13, 220);
        break;
      case 'turbo':
        noise(audio, 0.25, 0.12, 1800);
        tone(audio, 220, 0.3, 'sawtooth', 0.12, 980);
        break;
      case 'shield':
        tone(audio, 520, 0.26, 'sine', 0.12, 780);
        tone(audio, 780, 0.18, 'sine', 0.08, 1040, 0.08);
        break;
      case 'spring':
        tone(audio, 300, 0.16, 'sine', 0.12, 900);
        tone(audio, 520, 0.18, 'sine', 0.09, 1200, 0.1);
        break;
      case 'slick':
        noise(audio, 0.28, 0.1, 700);
        tone(audio, 140, 0.22, 'sine', 0.06, 90);
        break;
      case 'spin':
        tone(audio, 520, 0.45, 'sawtooth', 0.14, 110);
        noise(audio, 0.3, 0.06, 900);
        break;
      case 'bump':
        noise(audio, 0.08, 0.12, 500);
        tone(audio, 95, 0.12, 'square', 0.1, 60);
        break;
      case 'boost':
        tone(audio, 180, 0.24, 'sawtooth', 0.13, 760);
        noise(audio, 0.18, 0.08, 2400);
        break;
      case 'drift':
        noise(audio, 0.08, 0.05, 3200, 0, 'highpass');
        break;
      case 'lap':
        tone(audio, 660, 0.1, 'triangle', 0.12);
        tone(audio, 880, 0.16, 'triangle', 0.12, null, 0.09);
        break;
      case 'finalLap':
        tone(audio, 660, 0.1, 'square', 0.11);
        tone(audio, 880, 0.1, 'square', 0.11, null, 0.1);
        tone(audio, 1320, 0.22, 'square', 0.12, null, 0.2);
        break;
      case 'finish':
        [523, 659, 784, 1046].forEach((f, i) => tone(audio, f, 0.22, 'triangle', 0.12, null, i * 0.11));
        noise(audio, 0.35, 0.05, 2600, 0.1);
        break;
      case 'click':
        tone(audio, 820, 0.045, 'square', 0.08);
        break;
      case 'gate':
        tone(audio, 120, 0.16, 'square', 0.12, 70);
        noise(audio, 0.12, 0.07, 420);
        break;
      default:
        tone(audio, 440, 0.08, 'sine', 0.08);
    }
  } catch (e) {}
}

export function setEngine(audio, speedRatio, drifting) {
  if (!audio || !audio.ctx) return;
  if (!audio || !audio.ctx || !audio.master) return;
  const ctx = audio.ctx;
  try {
    if (!audio.engine) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      osc.start();
      audio.engine = { osc, filter, gain };
    }
    const e = audio.engine;
    const ratio = clamp(speedRatio || 0, 0, 1.5);
    if (audio.muted || ratio <= 0) {
      e.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      return;
    }
    e.osc.frequency.setTargetAtTime(55 + 165 * ratio, ctx.currentTime, 0.04);
    e.filter.frequency.setTargetAtTime(400 + 1200 * ratio + (drifting ? 300 : 0), ctx.currentTime, 0.05);
    e.gain.gain.setTargetAtTime(0.025, ctx.currentTime, 0.04);
  } catch (e) {}
}
