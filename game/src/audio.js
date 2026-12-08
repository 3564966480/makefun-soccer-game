// Sound only: tiny WebAudio blips, no audio files. The context is created on
// the first user gesture (browsers block audio before one); every call is safe
// to make before that, and safe when audio is off entirely.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return context !== null && context.state === 'running';
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext === undefined) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      context = null;
      return false;
    }
    return context.state === 'running';
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(amp);
    amp.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    if (!ensure()) return;
    const now = context.currentTime;
    const length = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start(now);
  }

  return {
    /** Unlock audio from a user gesture; call from any click or key press. */
    unlock() {
      if (context !== null && context.state === 'suspended') {
        context.resume().catch(() => {});
      } else {
        ensure();
      }
    },
    /** A kicked ball: a low thump. */
    kick() {
      tone(150, 0.09, 'sine', 0.9, 55);
      noise(0.05, 0.25, 900);
    },
    /** A save: a soft glove thud and a short gasp of the crowd. */
    save() {
      tone(220, 0.12, 'triangle', 0.5, 130);
      noise(0.25, 0.12, 1400);
    },
    /** A goal: the crowd roars, then a little rising cheer. */
    goal() {
      noise(0.9, 0.5, 2400);
      tone(523, 0.16, 'triangle', 0.35);
      setTimeout(() => tone(659, 0.16, 'triangle', 0.35), 110);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.4), 220);
    },
    /** The referee's whistle: two short blasts, or one long one. */
    whistle(long) {
      tone(2350, long ? 0.7 : 0.16, 'square', 0.12);
      if (!long) setTimeout(() => tone(2350, 0.16, 'square', 0.12), 200);
    },
    /** A menu click. */
    click() {
      tone(660, 0.05, 'sine', 0.3);
    },
  };
}
