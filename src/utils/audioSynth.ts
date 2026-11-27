/**
 * High-fidelity Romantic Wedding Piano & Harp arpeggio synthesizer
 * Runs on standard Web Audio API with zero external network requests
 */

class RomanticWeddingSynth {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private timerId: number | null = null;
  private currentStep = 0;
  private masterGain: GainNode | null = null;
  private volume = 0.7;

  // Romantic chord progression in E-flat major / C-minor warmth
  // Notes in Hz
  private chords = [
    // Eb major 7 (Eb3, G3, Bb3, D4, G4)
    [155.56, 196.0, 233.08, 293.66, 392.0],
    // Cm9 (C3, G3, Bb3, D4, Eb4)
    [130.81, 196.0, 233.08, 293.66, 311.13],
    // Ab add9 (Ab2, Eb3, C4, Eb4, Bb4)
    [103.83, 155.56, 261.63, 311.13, 466.16],
    // Bb sus4 -> Bb (Bb2, F3, Bb3, D4, F4)
    [116.54, 174.61, 233.08, 293.66, 349.23],
  ];

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public start() {
    if (this.isPlaying) return;
    this.initContext();
    this.isPlaying = true;
    this.currentStep = 0;
    this.scheduleNextNote();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', decayFactor = 1.0) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Warm soft acoustic piano / harp filter
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(350, now + duration);

    // Envelope
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24 * decayFactor, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.1);
  }

  private scheduleNextNote() {
    if (!this.isPlaying || !this.ctx) return;

    const chordIndex = Math.floor(this.currentStep / 8) % this.chords.length;
    const noteInChord = this.currentStep % 8;
    const chord = this.chords[chordIndex];

    // Arpeggiated sequence: Root bass, then sparkling treble notes
    if (noteInChord === 0) {
      // Bass note
      this.playTone(chord[0], 2.8, 'triangle', 0.85);
      this.playTone(chord[1], 2.2, 'sine', 0.6);
    }

    const noteIndex = [0, 1, 2, 3, 4, 3, 2, 1][noteInChord];
    const freq = chord[noteIndex % chord.length];

    // High sparkling overtone
    const octaveBonus = noteInChord >= 3 ? 1 : 0.5;
    this.playTone(freq * (noteInChord === 4 ? 2 : 1), 1.6, 'sine', 0.55 * octaveBonus);

    this.currentStep++;
    // Arpeggio tempo: ~360ms per step
    this.timerId = window.setTimeout(() => {
      this.scheduleNextNote();
    }, 360);
  }
}

export const weddingSynth = new RomanticWeddingSynth();
