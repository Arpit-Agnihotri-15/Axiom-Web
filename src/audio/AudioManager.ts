export type AmbienceTheme = 'orphanage' | 'cathedral' | 'shenlong' | 'boss';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientTimer: number | null = null;
  private muted = false;
  private volume = 0.55;
  private currentTheme: AmbienceTheme | null = null;

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.24;
      this.ambientGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  setAmbience(theme: AmbienceTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.unlock();
    if (!this.ctx || !this.ambientGain) return;

    this.stopAmbienceNodes();

    const now = this.ctx.currentTime;
    const freqs =
      theme === 'orphanage'
        ? [196, 246.94, 293.66] // warm Gmaj morning organ pad
        : theme === 'cathedral'
          ? [146.83, 220, 261.63, 329.63] // sacred Dmin9 choir pad
          : theme === 'shenlong'
            ? [164.81, 220, 293.66] // pentatonic mountain drone
            : [82.41, 110, 123.47, 164.81]; // menacing boss drone

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = theme === 'boss' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(theme === 'boss' ? 420 : 650, now);
      g.gain.setValueAtTime(0.06, now);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.ambientGain);
      osc.start();
      this.ambientNodes.push(osc, filter, g);
    }

    // Subtle procedural melody motif
    const scale =
      theme === 'orphanage'
        ? [392, 440, 493.88, 587.33]
        : theme === 'cathedral'
          ? [293.66, 349.23, 440, 523.25]
          : theme === 'shenlong'
            ? [329.63, 392, 440, 587.33, 659.25] // Eastern pentatonic
            : [164.81, 196, 220, 246.94, 311.13];

    let step = 0;
    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.ambientGain || this.muted) return;
      if (theme === 'boss') {
        this.playBossPulse(scale[step % scale.length]);
      } else if (step % 2 === 0) {
        this.playChime(scale[(step * 3) % scale.length], 0.045, 1.4);
      }
      step++;
    }, theme === 'boss' ? 680 : 1400);
  }

  private stopAmbienceNodes(): void {
    if (this.ambientTimer !== null) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    for (const n of this.ambientNodes) {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore stopped nodes
      }
    }
    this.ambientNodes = [];
  }

  private playChime(freq: number, vol = 0.06, dur = 1.1): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  private playBossPulse(freq: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.5, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.25);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playFootstep(): void {
    this.playNoiseBurst(0.04, 380, 0.055);
  }

  playDialogueCue(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playSwordSlash(combo = 1): void {
    this.unlock();
    this.playNoiseBurst(0.16, combo === 1 ? 1600 : 2100, 0.22);
    this.playSweep(combo === 1 ? 420 : 520, 140, 0.14, 'triangle', 0.14);
  }

  playHitImpact(): void {
    this.playNoiseBurst(0.12, 650, 0.28);
    this.playSweep(180, 55, 0.16, 'sawtooth', 0.24);
  }

  playGuardClang(): void {
    this.playSweep(980, 740, 0.18, 'square', 0.14);
    this.playSweep(1480, 1200, 0.22, 'sine', 0.16);
  }

  playMagicCast(): void {
    this.unlock();
    this.playSweep(360, 980, 0.28, 'sine', 0.18);
    this.playSweep(540, 1420, 0.32, 'triangle', 0.12);
  }

  playMissionComplete(): void {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playChime(f, 0.22, 0.8), idx * 95);
    });
  }

  playDragonRoar(): void {
    this.unlock();
    this.playSweep(165, 58, 1.35, 'sawtooth', 0.34);
    this.playSweep(110, 42, 1.5, 'square', 0.20);
    this.playNoiseBurst(1.2, 420, 0.28);
  }

  playFireBreath(): void {
    this.unlock();
    this.playNoiseBurst(1.5, 920, 0.32);
    this.playSweep(240, 90, 1.2, 'sawtooth', 0.15);
  }

  playPowerUp(): void {
    this.unlock();
    this.playSweep(110, 440, 1.4, 'sawtooth', 0.22);
    this.playSweep(220, 880, 1.6, 'sine', 0.18);
  }

  private playSweep(f0: number, f1: number, dur: number, type: OscillatorType, gainVal: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playNoiseBurst(dur: number, cutoff: number, gainVal: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start();
  }
}
