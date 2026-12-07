// audio.js — procedural WebAudio sounds for the soccer game.
// Every sound is synthesised (no audio files): kick thump, referee whistle,
// crowd cheer, goal horn and menu click. Audio starts only after a user
// gesture, so it never fights the browser autoplay policy.

export class GameAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return true;
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.context.destination);
      return true;
    } catch {
      return false;
    }
  }

  unlock() {
    this.ensureContext();
  }

  tone(frequency, duration, type, volume, slideTo) {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  noiseBurst(duration, volume, filterFrequency) {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime;
    const length = Math.floor(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = 0.8;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
  }

  playKick(power) {
    this.tone(140, 0.09, 'sine', 0.25 + power * 0.45, 55);
    this.noiseBurst(0.05, 0.12, 900);
  }

  playPass() {
    this.tone(220, 0.07, 'sine', 0.2, 110);
  }

  playWhistle(blasts) {
    for (let i = 0; i < blasts; i++) {
      const start = i * 0.28;
      setTimeout(() => this.tone(2350, 0.22, 'square', 0.12), start * 1000);
    }
  }

  playCheer() {
    this.noiseBurst(1.6, 0.5, 1100);
    this.noiseBurst(1.2, 0.3, 2400);
    this.tone(392, 0.5, 'sawtooth', 0.06, 523);
  }

  playGoalHorn() {
    this.tone(220, 0.7, 'sawtooth', 0.16, 220);
    this.tone(277, 0.7, 'sawtooth', 0.14, 277);
    this.tone(330, 0.7, 'sawtooth', 0.12, 330);
  }

  playClick() {
    this.tone(660, 0.06, 'triangle', 0.18, 880);
  }
}
