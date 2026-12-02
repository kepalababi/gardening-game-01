// All sound is synthesized with WebAudio: no audio files, nothing over the network.
// The context is created on the first user gesture; every call guards for a missing
// or suspended context, so the game is silent (never broken) without one.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const c = ensure();
    if (!c || !master) return;
    if (c.state === 'suspended') void c.resume();
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function splash() {
    const c = ensure();
    if (!c || !master) return;
    if (c.state === 'suspended') void c.resume();
    const dur = 0.22;
    const size = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, size, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.value = 0.5;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    plant() {
      tone(520, 0.09, 'sine', 0.5, 0, 760);
    },
    water() {
      splash();
    },
    harvest() {
      tone(660, 0.1, 'triangle', 0.5);
      tone(880, 0.16, 'triangle', 0.5, 0.08);
    },
    coin() {
      tone(1320, 0.12, 'sine', 0.35, 0, 1760);
    },
    clear() {
      tone(220, 0.12, 'square', 0.25, 0, 110);
    },
    error() {
      tone(160, 0.14, 'sawtooth', 0.25);
    },
    dayEnd() {
      tone(523, 0.12, 'triangle', 0.45);
      tone(659, 0.12, 'triangle', 0.45, 0.1);
      tone(784, 0.2, 'triangle', 0.45, 0.2);
    },
    seasonEnd() {
      tone(523, 0.15, 'triangle', 0.5);
      tone(659, 0.15, 'triangle', 0.5, 0.13);
      tone(784, 0.15, 'triangle', 0.5, 0.26);
      tone(1047, 0.3, 'triangle', 0.5, 0.39);
    },
  };
}
