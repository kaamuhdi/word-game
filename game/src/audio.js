// Sounds: tiny WebAudio synth blips, no audio files. The context is created lazily
// on the first sound, so a headless screenshot run stays silent and error-free.
let context = null;
let muted = false;

/** Turns all sounds on or off. */
export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** One oscillator note: frequency, seconds long, starting after `delay` seconds. */
function note(freq, seconds, delay, type, gain) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const t = ctx.currentTime + delay;
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  } catch {
    // Audio is decoration: a failure here must never break the game.
  }
}

/** A tile joins the selection. */
export function soundSelect() {
  note(520, 0.07, 0, 'triangle', 0.08);
}

/** A word was accepted. */
export function soundValid() {
  note(523, 0.1, 0, 'sine', 0.12);
  note(784, 0.14, 0.08, 'sine', 0.12);
}

/** A word was rejected. */
export function soundInvalid() {
  note(160, 0.18, 0, 'sawtooth', 0.06);
}

/** A steal: a quick rising run. */
export function soundSteal() {
  note(392, 0.09, 0, 'triangle', 0.12);
  note(523, 0.09, 0.08, 'triangle', 0.12);
  note(659, 0.09, 0.16, 'triangle', 0.12);
  note(880, 0.18, 0.24, 'triangle', 0.12);
}

/** The match is won. */
export function soundWin() {
  note(523, 0.12, 0, 'sine', 0.12);
  note(659, 0.12, 0.11, 'sine', 0.12);
  note(784, 0.12, 0.22, 'sine', 0.12);
  note(1047, 0.28, 0.33, 'sine', 0.14);
}

/** A button click. */
export function soundClick() {
  note(660, 0.05, 0, 'square', 0.04);
}
