// Every sound is synthesized with the Web Audio API — no audio files.
// Short oscillator/noise bursts: punch thud, kick thump, block tick, special
// whoosh, KO boom, round bell.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    jab() { tone(180, 0.08, 'square', 0.5, 90); noise(0.06, 0.35, 1800); },
    kick() { tone(120, 0.14, 'sine', 0.9, 45); noise(0.1, 0.5, 900); },
    block() { tone(520, 0.05, 'triangle', 0.35, 420); },
    special() { tone(300, 0.4, 'sawtooth', 0.4, 1200); noise(0.35, 0.3, 3000); },
    hit() { tone(90, 0.16, 'sine', 0.8, 40); noise(0.12, 0.55, 1200); },
    ko() { tone(70, 0.7, 'sine', 1.0, 28); noise(0.6, 0.8, 500); tone(880, 0.3, 'triangle', 0.25, 440); },
    bell() { tone(1180, 0.5, 'sine', 0.5); tone(1560, 0.4, 'sine', 0.3); },
  };
}
