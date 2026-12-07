// Sound with no audio files: every effect is a small WebAudio oscillator,
// built on the first user gesture (browsers block sound before one).

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  /** Call on any key or click, so the first real sound is allowed. */
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  return {
    unlock,
    setMuted(value) {
      muted = value;
    },
    /** The scan's ping, rising as the pulse goes out. */
    scan() {
      tone(520, 0.5, 'sine', 0.12, 0, 1040);
    },
    /** A discovery lands: two bright notes. */
    discover() {
      tone(660, 0.18, 'triangle', 0.14);
      tone(990, 0.3, 'triangle', 0.14, 0.12);
    },
    /** A survey finishes: a small cash-register chime. */
    survey() {
      tone(740, 0.12, 'square', 0.06);
      tone(1108, 0.2, 'square', 0.06, 0.09);
    },
    /** A fuel canister pops. */
    pickup() {
      tone(880, 0.14, 'sine', 0.1, 0, 1320);
    },
    /** An asteroid hit: a dull thud. */
    hit() {
      tone(140, 0.22, 'sawtooth', 0.14, 0, 70);
    },
    /** The mission is won: a short rising fanfare. */
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.13, i * 0.13));
    },
    /** The mission is lost: a low falling note. */
    lose() {
      tone(330, 0.7, 'sawtooth', 0.1, 0, 110);
    },
  };
}
