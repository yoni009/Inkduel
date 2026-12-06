// Procedural Web Audio Synthesizer — zero external audio dependencies

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.65;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.5s white/pinkish noise buffer for whooshes, cracks, and paper snaps
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMenuPaused(paused: boolean): void {
    if (!this.ctx) return;
    if (paused && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (!paused && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  private createDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 256;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; ++i) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  /** Bandpass-filtered noise sweep modulated by limb/weapon velocity */
  public playWhoosh(intensity = 1.0): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const dur = Math.min(0.28, 0.12 + intensity * 0.09);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = 320 + intensity * 240;
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 2.8, now + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(180, now + dur);
    filter.Q.value = 2.6;

    const gain = this.ctx.createGain();
    const peak = Math.min(0.45, 0.16 + intensity * 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + dur * 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(now, Math.random() * 0.5);
    src.stop(now + dur + 0.02);
  }

  /** Layered sub-bass pitch drop + transient crack + weapon-tailored resonance scaled by damage */
  public playHit(damage: number, isHeavy: boolean, archetypeId?: string): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const scale = Math.min(1.5, Math.max(0.5, damage / 12));
    const isBlunt = archetypeId === 'sledge' || archetypeId === 'ignis';
    const isBallistic = archetypeId === 'caliber';
    const isBlade =
      archetypeId === 'kuroblade' ||
      archetypeId === 'grimveil' ||
      archetypeId === 'onikaze' ||
      archetypeId === 'kagero';

    // 1. Sub-bass punch drop
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = isHeavy || isBlunt ? 'triangle' : 'sine';
    const baseStart = isBlunt ? (isHeavy ? 128 : 112) : isHeavy ? 155 : 135;
    subOsc.frequency.setValueAtTime(baseStart, now);
    subOsc.frequency.exponentialRampToValueAtTime(isBlunt ? 30 : 35, now + (isHeavy ? 0.23 : 0.12));

    subGain.gain.setValueAtTime((isBlunt ? 0.62 : 0.54) * scale, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.25 : 0.13));

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createDistortionCurve(isHeavy ? 38 * scale : 14);
    shaper.oversample = '2x';

    subOsc.connect(shaper);
    shaper.connect(subGain);
    subGain.connect(this.masterGain);

    subOsc.start(now);
    subOsc.stop(now + 0.27);

    // 2. Crisp transient noise crack
    const crackSrc = this.ctx.createBufferSource();
    crackSrc.buffer = this.noiseBuffer;

    const hpFilter = this.ctx.createBiquadFilter();
    hpFilter.type = 'highpass';
    hpFilter.frequency.setValueAtTime(isBallistic ? 2100 : isBlade ? 1650 : isHeavy ? 880 : 1400, now);

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime((isBallistic ? 0.52 : 0.44) * scale, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.11 : 0.06));

    crackSrc.connect(hpFilter);
    hpFilter.connect(crackGain);
    crackGain.connect(this.masterGain);

    crackSrc.start(now, Math.random() * 0.4);
    crackSrc.stop(now + 0.13);

    // 3. Subtle blade ring / card snap accent
    if (isBlade || archetypeId === 'kard') {
      const zing = this.ctx.createOscillator();
      const zGain = this.ctx.createGain();
      zing.type = 'sine';
      const zFreq = archetypeId === 'kard' ? 1480 : archetypeId === 'grimveil' ? 880 : 1240;
      zing.frequency.setValueAtTime(zFreq, now);
      zing.frequency.exponentialRampToValueAtTime(zFreq * 0.84, now + 0.09);
      zGain.gain.setValueAtTime(0.08 * scale, now);
      zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      zing.connect(zGain);
      zGain.connect(this.masterGain);
      zing.start(now);
      zing.stop(now + 0.1);
    }
  }

  /** High-Q metallic resonant bell harmonics for Parry & Weapon Clash */
  public playParryOrClash(isClash = false): void {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;

    const now = this.ctx.currentTime;
    const freqs = isClash ? [920, 1480, 2340, 3180] : [1046, 1568, 2637];
    const dur = isClash ? 0.45 : 0.32;

    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + dur);

      filter.type = 'bandpass';
      filter.frequency.value = f;
      filter.Q.value = 14;

      const amp = 0.22 / (idx + 1);
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur * (1 - idx * 0.12));

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  /** Low-pass thud triggered on IK foot ground contact */
  public playFootstep(isLanding = false): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const dur = isLanding ? 0.11 : 0.055;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isLanding ? 420 : 290, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isLanding ? 0.24 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);

    src.start(now, Math.random() * 0.6);
    src.stop(now + dur + 0.01);
  }

  /** Crisp cloth-and-air lift transient for short-hop vs full-hop */
  public playJump(isShortHop = false): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const dur = isShortHop ? 0.075 : 0.12;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isShortHop ? 760 : 540, now);
    bp.frequency.exponentialRampToValueAtTime(isShortHop ? 1320 : 1120, now + dur);
    bp.Q.value = 1.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isShortHop ? 0.11 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.4);
    src.stop(now + dur + 0.01);
  }

  /** Dramatic ink-splatter pillar explosion on blast zone KO */
  public playKOBlast(isFinalStock: boolean): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const dur = isFinalStock ? 0.95 : 0.6;

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(850, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + dur);

    oscGain.gain.setValueAtTime(0.42, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(lp);
    lp.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750, now);
    bp.frequency.exponentialRampToValueAtTime(160, now + dur * 0.85);
    bp.Q.value = 1.2;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.9);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + dur);
  }

  /** Crisp paper-snap & ink-brush sound for menu navigation and selection */
  public playUISnap(isConfirm = false): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isConfirm ? 2400 : 1850, now);
    bp.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isConfirm ? 0.22 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isConfirm ? 0.08 : 0.045));

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.3);
    src.stop(now + 0.09);

    if (isConfirm) {
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
      oGain.gain.setValueAtTime(0.14, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(oGain);
      oGain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  /** Dramatic rising resonant chime + fighter-tailored sonic signature for 100% Super activation */
  public playSuperFlash(fighterId?: string): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const dur = 0.48;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = fighterId === 'grimveil' || fighterId === 'sledge' || fighterId === 'kagero' ? 'sawtooth' : 'triangle';

    const startHz =
      fighterId === 'sledge' || fighterId === 'kagero'
        ? 48
        : fighterId === 'grimveil'
          ? 54
          : fighterId === 'caliber'
            ? 88
            : 68;
    const peakHz =
      fighterId === 'caliber'
        ? 420
        : fighterId === 'onikaze' || fighterId === 'kard'
          ? 300
          : 220;

    sub.frequency.setValueAtTime(startHz, now);
    sub.frequency.exponentialRampToValueAtTime(peakHz, now + dur * 0.55);
    sub.frequency.exponentialRampToValueAtTime(Math.max(36, startHz * 0.78), now + dur);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(fighterId === 'caliber' ? 2400 : 1600, now + dur * 0.5);

    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    sub.connect(lp);
    lp.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + dur + 0.02);

    const chord =
      fighterId === 'grimveil'
        ? [370, 554, 740]
        : fighterId === 'caliber'
          ? [880, 1320, 2200]
          : fighterId === 'sledge' || fighterId === 'kagero'
            ? [293, 440, 880]
            : fighterId === 'ignis'
              ? [523, 784, 1568]
              : [660, 1320, 1980];

    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const bell = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bell.type = fighterId === 'caliber' && idx === 2 ? 'sawtooth' : 'sine';
      bell.frequency.setValueAtTime(freq, now);
      bell.frequency.exponentialRampToValueAtTime(freq * (fighterId === 'kard' ? 1.04 : 0.99), now + 0.36);
      bGain.gain.setValueAtTime(0.12 / (idx * 0.35 + 1), now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      bell.connect(bGain);
      bGain.connect(this.masterGain);
      bell.start(now);
      bell.stop(now + 0.4);
    });
  }

  /** Muted wooden/ink thump when blocking an attack */
  public playGuardBlock(): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Shattering low-mid crunch + descending chime on Guard Break */
  public playGuardBreak(): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.32);
    bp.Q.value = 1.8;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.36);

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.38);
    oGain.gain.setValueAtTime(0.22, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  /** Crisp whoosh-snap for ukemi Tech Roll & Ledge Grab */
  public playTech(): void {
    this.init();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Taiko strike + subtle character-tuned pentatonic victory chime */
  public playVictoryCue(fighterId?: string): void {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;

    const now = this.ctx.currentTime;
    const drum = this.ctx.createOscillator();
    const dGain = this.ctx.createGain();
    drum.type = 'triangle';
    drum.frequency.setValueAtTime(115, now);
    drum.frequency.exponentialRampToValueAtTime(42, now + 0.34);
    dGain.gain.setValueAtTime(0.32, now);
    dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    drum.connect(dGain);
    dGain.connect(this.masterGain);
    drum.start(now);
    drum.stop(now + 0.38);

    const basePitch =
      fighterId === 'grimveil'
        ? 293.66
        : fighterId === 'onikaze'
          ? 392.0
          : fighterId === 'kagero' || fighterId === 'sledge'
            ? 246.94
            : fighterId === 'caliber'
              ? 349.23
              : 329.63;
    const notes = [basePitch, basePitch * 1.25, basePitch * 1.5, basePitch * 2.0];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + 0.06 + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (idx === 3 ? 0.58 : 0.34));
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }
}

export const audioEngine = new ProceduralAudioEngine();
