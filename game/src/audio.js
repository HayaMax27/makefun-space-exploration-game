// Synthesised WebAudio sounds: no audio files, everything is an oscillator.
// A soft thruster hum, a survey chime, a scan ping, a dock clunk and a hull alarm.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let hum = null;
  let humGain = null;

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

  function tone(freq, duration, type, volume, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration);
    } catch {
      // Audio is decoration: a failure here never stops the game.
    }
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.setThrust(false);
      return muted;
    },
    isMuted() {
      return muted;
    },
    setThrust(on) {
      if (muted || !on) {
        if (hum) {
          try { hum.stop(); } catch { /* already stopped */ }
          hum = null;
          humGain = null;
        }
        return;
      }
      const ac = ensure();
      if (!ac || hum) return;
      try {
        hum = ac.createOscillator();
        humGain = ac.createGain();
        hum.type = 'sawtooth';
        hum.frequency.setValueAtTime(52, ac.currentTime);
        humGain.gain.setValueAtTime(0.035, ac.currentTime);
        hum.connect(humGain).connect(ac.destination);
        hum.start();
      } catch {
        hum = null;
      }
    },
    scan() { tone(880, 0.5, 'sine', 0.12, 1760); },
    surveyTick() { tone(660, 0.08, 'sine', 0.06); },
    charted() {
      tone(523, 0.18, 'triangle', 0.14);
      setTimeout(() => tone(784, 0.28, 'triangle', 0.14), 120);
    },
    dock() { tone(220, 0.2, 'square', 0.08, 110); },
    hit() { tone(140, 0.25, 'square', 0.16, 70); },
    alarm() { tone(440, 0.4, 'sawtooth', 0.1, 330); },
    win() {
      tone(523, 0.25, 'triangle', 0.14);
      setTimeout(() => tone(659, 0.25, 'triangle', 0.14), 160);
      setTimeout(() => tone(784, 0.5, 'triangle', 0.14), 320);
    },
  };
}
