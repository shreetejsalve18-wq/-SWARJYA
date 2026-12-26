// 100% procedural Web Audio API sound & Maharashtrian-inspired music synthesizer (zero external MP3s)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicVolume = 0.45;
  private sfxVolume = 0.65;
  private musicTimer: number | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private isPlayingMusic = false;
  private beatStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.35;
      this.sfxGain.gain.value = this.sfxVolume;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.35, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || this.isPlayingMusic) return;
    this.isPlayingMusic = true;

    // Tanpura-inspired Sa-Pa drone (D2 & A2)
    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc2 = ctx.createOscillator();
    const droneFilter = ctx.createBiquadFilter();
    const droneGain = ctx.createGain();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 340;
    droneGain.gain.value = 0.16;

    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 73.42; // D2
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 110.0; // A2

    this.droneOsc1.connect(droneFilter);
    this.droneOsc2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.musicGain);

    this.droneOsc1.start();
    this.droneOsc2.start();

    // Gentle Dhol-Tasha rhythmic pulse & Raga Bhupali / Desh motif
    const scaleNotes = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33]; // D major pentatonic (Bhupali-like)
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.musicVolume <= 0.01) return;
      const now = this.ctx.currentTime;
      const step = this.beatStep % 16;

      // Dhol low thump on 0, 4, 8, 10, 12
      if (step === 0 || step === 4 || step === 8 || step === 10 || step === 12) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(step === 0 ? 105 : 88, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
        g.gain.setValueAtTime(step === 0 ? 0.28 : 0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // Soft melodic flute/tutari phrase
      if (step % 2 === 0 && (step === 0 || step === 2 || step === 6 || step === 8 || step === 12)) {
        const noteIdx = (step * 3 + Math.floor(this.beatStep / 16)) % scaleNotes.length;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(scaleNotes[noteIdx], now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.48);
      }

      this.beatStep++;
    }, 280);
  }

  public stopMusic(): void {
    this.isPlayingMusic = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
    } catch {
      // ignore
    }
    this.droneOsc1 = null;
    this.droneOsc2 = null;
  }

  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playSwordSwing(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const dur = heavy ? 0.28 : 0.16;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 650 : 1200, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.35 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playMetalHit(blocked = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = blocked ? [880, 1320, 1980] : [420, 680];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = blocked ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.18);
      g.gain.setValueAtTime(blocked ? 0.16 / (idx + 1) : 0.22 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.22);
    });
  }

  public playBowRelease(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.18);
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playHoofbeat(gallop = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(gallop ? 150 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
    g.gain.setValueAtTime(gallop ? 0.18 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playHorseNeigh(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.linearRampToValueAtTime(640, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.45);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;

    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playTutariFanfare(victory = true): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = victory ? [293.66, 369.99, 440.0, 587.33] : [293.66, 261.63, 220.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const start = now + idx * 0.16;
      osc.frequency.setValueAtTime(freq, start);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }
}

export const soundEngine = new SoundEngine();
