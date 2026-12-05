/**
 * Karplus-Strong Physical-Modeling 3-Guitar Web Audio Engine
 * Supports Acoustic Steel (民谣钢弦), Classical Nylon (古典尼龙), Clean Electric (清音电吉他),
 * realistic staggered strumming, muted buzz demonstration, metronome clicks, and 4-style backing tracks.
 */

export type GuitarVoice = 'acoustic' | 'classical' | 'electric';
export type MetronomeTone = 'wood' | 'beep' | 'rim';
export type BackingStyle = 'pop' | 'rock' | 'blues' | 'jazz';

export const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64] as const; // 6E 5A 4D 3G 2B 1E

export function midiToFreq(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq: number, a4 = 440): number {
  return 69 + 12 * Math.log2(freq / a4);
}

interface VoiceProfile {
  decay: number;
  brightness: number; // 0..1 blend of lowpass filter
  bodyFreq: number;
  bodyQ: number;
  bodyGain: number;
  pickAttack: number;
  durationSec: number;
}

const VOICE_PROFILES: Record<GuitarVoice, VoiceProfile> = {
  acoustic: {
    decay: 0.9962,
    brightness: 0.56,
    bodyFreq: 214,
    bodyQ: 1.6,
    bodyGain: 4.5,
    pickAttack: 0.92,
    durationSec: 2.3,
  },
  classical: {
    decay: 0.9952,
    brightness: 0.34,
    bodyFreq: 168,
    bodyQ: 1.3,
    bodyGain: 5.5,
    pickAttack: 0.52,
    durationSec: 2.1,
  },
  electric: {
    decay: 0.9974,
    brightness: 0.72,
    bodyFreq: 780,
    bodyQ: 1.1,
    bodyGain: 3.2,
    pickAttack: 0.85,
    durationSec: 2.6,
  },
};

class GuitarSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private voice: GuitarVoice = 'acoustic';
  private bufferCache = new Map<string, AudioBuffer>();
  private a4 = 440;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.78;

      this.reverbNode = this.createShimmerImpulse(this.ctx, 1.35, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.16;

      this.masterGain.connect(this.compressor);
      this.masterGain.connect(this.reverbSend);
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createShimmerImpulse(ctx: AudioContext, seconds: number, decay: number): ConvolverNode {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        prev = prev * 0.62 + white * 0.38;
        data[i] = prev * env * 0.45;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  public setVoice(v: GuitarVoice): void {
    this.voice = v;
  }

  public getVoice(): GuitarVoice {
    return this.voice;
  }

  public setA4(hz: number): void {
    if (Math.abs(this.a4 - hz) > 0.05) {
      this.a4 = hz;
      this.bufferCache.clear();
    }
  }

  public getA4(): number {
    return this.a4;
  }

  public unlock(): void {
    this.ensureContext();
  }

  /**
   * Generate Karplus-Strong plucked string AudioBuffer with deterministic warm excitation.
   */
  private getPluckBuffer(midi: number, voice: GuitarVoice, muted = false): AudioBuffer {
    const key = `${voice}:${midi}:${muted ? 'm' : 'c'}:${this.a4}`;
    const cached = this.bufferCache.get(key);
    if (cached) return cached;

    const ctx = this.ensureContext();
    const sr = ctx.sampleRate;
    const profile = VOICE_PROFILES[voice];
    const freq = Math.max(55, Math.min(2200, midiToFreq(midi, this.a4)));
    const duration = muted ? 0.24 : profile.durationSec;
    const length = Math.floor(sr * duration);
    const buffer = ctx.createBuffer(1, length, sr);
    const out = buffer.getChannelData(0);

    const periodFloat = sr / freq;
    const N = Math.max(8, Math.floor(periodFloat));
    const frac = periodFloat - N;
    const allpassCoeff = (1 - frac) / (1 + frac);

    const ring = new Float32Array(N);
    // Deterministic seeded PRNG so cached timbres sound balanced and clean
    let seed = (midi * 2654435761) ^ (voice.charCodeAt(0) * 97);
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };

    // Shaped pluck excitation (comb + soft lowpass for finger/pick position)
    let lp = 0;
    const pickPos = voice === 'classical' ? 0.26 : voice === 'electric' ? 0.16 : 0.2;
    const combDelay = Math.max(1, Math.floor(N * pickPos));
    const raw = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const n = nextRand();
      lp = lp * (1 - profile.pickAttack * 0.55) + n * (profile.pickAttack * 0.55);
      raw[i] = lp;
    }
    let dc = 0;
    for (let i = 0; i < N; i++) {
      const val = raw[i] - 0.55 * raw[(i - combDelay + N) % N];
      ring[i] = val;
      dc += val;
    }
    dc /= N;
    for (let i = 0; i < N; i++) ring[i] -= dc;

    const decay = muted ? 0.905 : profile.decay - (freq > 350 ? 0.0014 : 0);
    const b0 = 0.5 + (profile.brightness - 0.5) * 0.35;
    const b1 = 1 - b0;
    let ptr = 0;
    let apPrevIn = 0;
    let apPrevOut = 0;

    for (let i = 0; i < length; i++) {
      const cur = ring[ptr];
      const next = ring[(ptr + 1) % N];
      const filtered = decay * (b0 * cur + b1 * next);
      // Fractional delay all-pass for exact pitch tuning
      const apOut = allpassCoeff * (filtered - apPrevOut) + apPrevIn;
      apPrevIn = filtered;
      apPrevOut = apOut;
      ring[ptr] = apOut;
      ptr = (ptr + 1) % N;

      // Subtle fret-buzz rattle simulation if muted demo
      let sample = apOut;
      if (muted && i < sr * 0.16) {
        const buzz = Math.sin(i * 0.38) * Math.exp(-i / (sr * 0.045)) * 0.18;
        sample = sample * 0.65 + buzz;
      }
      // Smooth fadeout tail to avoid clicks
      if (i > length - 800) {
        sample *= (length - i) / 800;
      }
      out[i] = sample;
    }

    // Normalize peak to ~0.72
    let peak = 0;
    for (let i = 0; i < length; i++) {
      const a = Math.abs(out[i]);
      if (a > peak) peak = a;
    }
    if (peak > 0.0001) {
      const scale = (muted ? 0.42 : 0.72) / peak;
      for (let i = 0; i < length; i++) out[i] *= scale;
    }

    if (this.bufferCache.size > 160) {
      const firstKey = this.bufferCache.keys().next().value;
      if (firstKey) this.bufferCache.delete(firstKey);
    }
    this.bufferCache.set(key, buffer);
    return buffer;
  }

  public playNote(
    midi: number,
    options?: {
      delaySec?: number;
      volume?: number;
      voice?: GuitarVoice;
      muted?: boolean;
      pan?: number;
    }
  ): void {
    const ctx = this.ensureContext();
    const voice = options?.voice ?? this.voice;
    const profile = VOICE_PROFILES[voice];
    const startTime = ctx.currentTime + (options?.delaySec ?? 0);
    const buffer = this.getPluckBuffer(midi, voice, options?.muted ?? false);

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'peaking';
    bodyFilter.frequency.value = profile.bodyFreq;
    bodyFilter.Q.value = profile.bodyQ;
    bodyFilter.gain.value = profile.bodyGain;

    const gain = ctx.createGain();
    gain.gain.value = options?.volume ?? 0.65;

    src.connect(bodyFilter);
    bodyFilter.connect(gain);

    if (typeof ctx.createStereoPanner === 'function' && options?.pan !== undefined) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.8, Math.min(0.8, options.pan));
      gain.connect(panner);
      panner.connect(this.masterGain!);
    } else {
      gain.connect(this.masterGain!);
    }

    src.start(startTime);
  }

  public playStringFret(
    stringIndex: number, // 0 = 6E (low), 5 = 1E (high)
    fret: number,
    options?: { delaySec?: number; volume?: number; voice?: GuitarVoice; muted?: boolean }
  ): void {
    const base = OPEN_STRING_MIDI[stringIndex] ?? 40;
    const pan = ((stringIndex - 2.5) / 3) * 0.25;
    this.playNote(base + Math.max(0, fret), { ...options, pan });
  }

  /**
   * Strum a 6-string fret array `[s6, s5, s4, s3, s2, s1]` where `-1` means muted/not played.
   */
  public strumChord(
    frets: readonly number[],
    options?: {
      direction?: 'down' | 'up';
      spreadSec?: number;
      volume?: number;
      voice?: GuitarVoice;
      delaySec?: number;
      capo?: number;
      mutedStringIndex?: number; // optional buzz simulation on a specific string
    }
  ): void {
    const dir = options?.direction ?? 'down';
    const spread = options?.spreadSec ?? 0.028;
    const baseDelay = options?.delaySec ?? 0;
    const capo = options?.capo ?? 0;
    const vol = options?.volume ?? 0.52;

    const indices = dir === 'down' ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0];
    let step = 0;
    for (const sIdx of indices) {
      const fret = frets[sIdx];
      if (fret === undefined || fret < 0) continue;
      const isMutedDemo = options?.mutedStringIndex === sIdx;
      this.playStringFret(sIdx, fret + capo, {
        delaySec: baseDelay + step * spread,
        volume: vol * (dir === 'down' ? 1 - step * 0.04 : 0.92),
        voice: options?.voice,
        muted: isMutedDemo,
      });
      step++;
    }
  }

  public arpeggioChord(
    frets: readonly number[],
    options?: { stepSec?: number; volume?: number; voice?: GuitarVoice; capo?: number }
  ): void {
    this.strumChord(frets, {
      direction: 'down',
      spreadSec: options?.stepSec ?? 0.24,
      volume: options?.volume ?? 0.62,
      voice: options?.voice,
      capo: options?.capo ?? 0,
    });
  }

  /**
   * High-precision metronome click with 3 distinct tones.
   */
  public playMetronomeClick(
    accent: 'strong' | 'normal' | 'sub',
    tone: MetronomeTone = 'wood',
    volume = 0.7,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    const t = ctx.currentTime + delaySec;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const vol = volume * (accent === 'strong' ? 0.95 : accent === 'normal' ? 0.65 : 0.35);

    if (tone === 'wood') {
      osc.type = 'triangle';
      const f = accent === 'strong' ? 1180 : accent === 'normal' ? 840 : 620;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.045);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.055);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.06);
    } else if (tone === 'beep') {
      osc.type = 'sine';
      const f = accent === 'strong' ? 1560 : accent === 'normal' ? 1046 : 784;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol * 0.75, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.07);
    } else {
      // Acoustic rim / woodblock percussive hit
      osc.type = 'sine';
      const f = accent === 'strong' ? 320 : 210;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.05);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.065);
    }
  }

  /**
   * Subtle bass + percussion groove beat for Scale Improvisation Backing Tracks.
   */
  public playBackingBeat(
    rootMidi: number,
    beatInBar: number, // 0..3
    style: BackingStyle,
    volume = 0.55
  ): void {
    const ctx = this.ensureContext();
    const t = ctx.currentTime;

    // Kick on 0 (and 2 for pop/rock)
    if (beatInBar === 0 || (beatInBar === 2 && style !== 'jazz')) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, t);
      kick.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      kGain.gain.setValueAtTime(volume * 0.7, t);
      kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      kick.connect(kGain);
      kGain.connect(this.masterGain!);
      kick.start(t);
      kick.stop(t + 0.17);
    }

    // Snare/brush on 1 and 3
    if (beatInBar === 1 || beatInBar === 3) {
      this.playMetronomeClick('normal', 'rim', volume * 0.6);
    }

    // Warm bass pulse on root / fifth
    const bassMidi = beatInBar === 2 ? rootMidi + 7 : rootMidi;
    if (beatInBar === 0 || beatInBar === 2 || style === 'jazz') {
      const bass = ctx.createOscillator();
      const bGain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(midiToFreq(bassMidi - 12, this.a4), t);
      bGain.gain.setValueAtTime(volume * 0.42, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      bass.connect(lp);
      lp.connect(bGain);
      bGain.connect(this.masterGain!);
      bass.start(t);
      bass.stop(t + 0.44);
    }

    // Soft guitar comping chord on beat 0 & 2 (or 1 & 3 for jazz/blues)
    const shouldComp =
      style === 'jazz' || style === 'blues'
        ? beatInBar === 1 || beatInBar === 3
        : beatInBar === 0 || beatInBar === 2;
    if (shouldComp) {
      const quality = style === 'blues' ? [0, 4, 7, 10] : style === 'jazz' ? [0, 3, 7, 10] : [0, 3, 7];
      quality.forEach((semi, idx) => {
        this.playNote(rootMidi + 12 + semi, {
          delaySec: idx * 0.015,
          volume: volume * 0.24,
          voice: style === 'rock' ? 'electric' : this.voice,
        });
      });
    }
  }
}

export const guitarSynth = new GuitarSynthEngine();
