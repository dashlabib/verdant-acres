// Every sound is synthesised with WebAudio — no audio files, no network.
// Short blips answer each action at once; a quiet pentatonic loop plays
// while gardening. Mute with M; audio starts on the first user gesture.
export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  let noteIndex = 0;

  function ensure() {
    if (!context) {
      try {
        context = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function noise(dur, gain, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const start = ctx.currentTime + when;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(start);
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted && musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      } else if (!muted) this.startMusic();
      return muted;
    },
    plant() {
      tone(392, 0.12, 'triangle', 0.15);
      tone(523.25, 0.1, 'triangle', 0.1, 0.05);
    },
    water() {
      noise(0.35, 0.2);
      tone(660, 0.15, 'sine', 0.06, 0.1);
    },
    harvest() {
      tone(523.25, 0.12, 'triangle', 0.15);
      tone(659.25, 0.12, 'triangle', 0.15, 0.07);
      tone(783.99, 0.2, 'triangle', 0.15, 0.14);
    },
    coin() {
      tone(987.77, 0.1, 'square', 0.06);
      tone(1318.5, 0.25, 'square', 0.06, 0.08);
    },
    sleep() {
      tone(329.63, 0.3, 'sine', 0.1);
      tone(261.63, 0.5, 'sine', 0.1, 0.15);
    },
    error() {
      tone(196, 0.15, 'sawtooth', 0.07);
    },
    startMusic() {
      if (musicTimer || muted) return;
      musicTimer = setInterval(() => {
        if (muted) return;
        const note = SCALE[noteIndex % SCALE.length];
        noteIndex += Math.random() < 0.3 ? 2 : 1;
        tone(note, 0.9, 'sine', 0.035);
        if (Math.random() < 0.25) tone(note / 2, 1.4, 'sine', 0.025);
      }, 620);
    },
  };
}
