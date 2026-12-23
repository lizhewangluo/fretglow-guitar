/**
 * Karplus-Strong Physical-Modeling 3-Guitar Web Audio Engine
 * Hardened for iOS WKWebView / Mobile Safari (Silent-Switch playback channel wake-up,
 * interrupted/suspended recovery, async resume scheduling, and crisp phone-speaker audibility).
 */

export type GuitarVoice = 'acoustic' | 'classical' | 'electric';
export type MetronomeTone = 'wood' | 'mech' | 'rim' | 'cowbell' | 'hihat' | 'beep';
export type MetronomeAccent = 'strong' | 'medium' | 'normal' | 'sub';
export type BackingStyle = 'pop' | 'rock' | 'blues' | 'jazz';
export type BandTrackId = 'melody' | 'guitar1' | 'guitar2' | 'drums' | 'bass' | 'keys' | 'click';
export type BandScoreTrackId = 'melody' | 'guitar1' | 'guitar2' | 'drums' | 'bass' | 'keys';
export type CountInVoiceMode = 'click' | 'zh' | 'en';

export interface BandTrackChannel {
  volume: number; // 0..1
  muted: boolean;
  solo: boolean;
}

export type BandMixerState = Record<BandTrackId, BandTrackChannel>;

export const DEFAULT_BAND_MIXER: BandMixerState = {
  melody: { volume: 0.72, muted: false, solo: false },
  guitar1: { volume: 0.88, muted: false, solo: false },
  guitar2: { volume: 0.8, muted: false, solo: false },
  drums: { volume: 0.78, muted: false, solo: false },
  bass: { volume: 0.76, muted: false, solo: false },
  keys: { volume: 0.64, muted: false, solo: false },
  click: { volume: 0.68, muted: false, solo: false },
};

export interface BandMixerPreset {
  id: 'full-band' | 'no-guitar1' | 'no-guitar2' | 'drums-bass' | 'guitar-solo';
  labelZh: string;
  labelEn: string;
  descZh: string;
  state: BandMixerState;
}

export const BAND_MIXER_PRESETS: BandMixerPreset[] = [
  {
    id: 'full-band',
    labelZh: '全乐队伴奏',
    labelEn: 'Full Band',
    descZh: '主旋律+双吉他+鼓+贝斯+钢琴全开',
    state: {
      melody: { volume: 0.72, muted: false, solo: false },
      guitar1: { volume: 0.88, muted: false, solo: false },
      guitar2: { volume: 0.8, muted: false, solo: false },
      drums: { volume: 0.78, muted: false, solo: false },
      bass: { volume: 0.76, muted: false, solo: false },
      keys: { volume: 0.64, muted: false, solo: false },
      click: { volume: 0.68, muted: false, solo: false },
    },
  },
  {
    id: 'no-guitar1',
    labelZh: '消主音吉他1',
    labelEn: 'Minus Lead Gtr1',
    descZh: '关电吉他1，保留节奏吉他2与全乐队跟弹',
    state: {
      melody: { volume: 0.56, muted: false, solo: false },
      guitar1: { volume: 0.88, muted: true, solo: false },
      guitar2: { volume: 0.82, muted: false, solo: false },
      drums: { volume: 0.84, muted: false, solo: false },
      bass: { volume: 0.82, muted: false, solo: false },
      keys: { volume: 0.66, muted: false, solo: false },
      click: { volume: 0.68, muted: false, solo: false },
    },
  },
  {
    id: 'no-guitar2',
    labelZh: '消节奏吉他2',
    labelEn: 'Minus Rhythm Gtr2',
    descZh: '关电吉他2扫弦，自己弹节奏伴奏',
    state: {
      melody: { volume: 0.65, muted: false, solo: false },
      guitar1: { volume: 0.82, muted: false, solo: false },
      guitar2: { volume: 0.8, muted: true, solo: false },
      drums: { volume: 0.84, muted: false, solo: false },
      bass: { volume: 0.82, muted: false, solo: false },
      keys: { volume: 0.62, muted: false, solo: false },
      click: { volume: 0.68, muted: false, solo: false },
    },
  },
  {
    id: 'drums-bass',
    labelZh: '纯鼓贝斯',
    labelEn: 'Drums & Bass',
    descZh: '只留节奏组，练稳律动必备',
    state: {
      melody: { volume: 0.6, muted: true, solo: false },
      guitar1: { volume: 0.86, muted: true, solo: false },
      guitar2: { volume: 0.8, muted: true, solo: false },
      drums: { volume: 0.9, muted: false, solo: false },
      bass: { volume: 0.88, muted: false, solo: false },
      keys: { volume: 0.54, muted: true, solo: false },
      click: { volume: 0.64, muted: false, solo: false },
    },
  },
  {
    id: 'guitar-solo',
    labelZh: '独奏双吉他',
    labelEn: 'Solo Guitars',
    descZh: '单独放大吉他声部听清指法细节',
    state: {
      melody: { volume: 0.72, muted: false, solo: false },
      guitar1: { volume: 0.94, muted: false, solo: true },
      guitar2: { volume: 0.78, muted: false, solo: true },
      drums: { volume: 0.78, muted: false, solo: false },
      bass: { volume: 0.76, muted: false, solo: false },
      keys: { volume: 0.64, muted: false, solo: false },
      click: { volume: 0.65, muted: false, solo: false },
    },
  },
];

/** Backward-compatible deep clone: migrates legacy v3.0 `{ guitar }` presets cleanly into `guitar1` + `guitar2`. */
export function cloneBandMixer(
  src?: Partial<BandMixerState> & { guitar?: BandTrackChannel }
): BandMixerState {
  const s = src ?? DEFAULT_BAND_MIXER;
  const legacyGtr = 'guitar' in s ? s.guitar : undefined;
  const pick = (id: BandTrackId, fallback?: BandTrackChannel): BandTrackChannel => {
    const ch = s[id] ?? fallback ?? DEFAULT_BAND_MIXER[id];
    return {
      volume: typeof ch.volume === 'number' ? ch.volume : DEFAULT_BAND_MIXER[id].volume,
      muted: Boolean(ch.muted),
      solo: Boolean(ch.solo),
    };
  };
  return {
    melody: pick('melody'),
    guitar1: pick('guitar1', legacyGtr),
    guitar2: pick('guitar2', legacyGtr),
    drums: pick('drums'),
    bass: pick('bass'),
    keys: pick('keys'),
    click: pick('click'),
  };
}

export const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64] as const; // 6E 5A 4D 3G 2B 1E

// Minimal valid 44-byte silent PCM WAV (8kHz, 8-bit mono, 1 sample) to switch iOS WebKit audio channel to media playback
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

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
    decay: 0.9964,
    brightness: 0.58,
    bodyFreq: 240,
    bodyQ: 1.5,
    bodyGain: 4.5,
    pickAttack: 0.92,
    durationSec: 2.3,
  },
  classical: {
    decay: 0.9954,
    brightness: 0.36,
    bodyFreq: 190,
    bodyQ: 1.3,
    bodyGain: 5.2,
    pickAttack: 0.54,
    durationSec: 2.1,
  },
  electric: {
    decay: 0.9974,
    brightness: 0.74,
    bodyFreq: 780,
    bodyQ: 1.1,
    bodyGain: 3.4,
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
  private bandPan: StereoPannerNode | null = null;
  private clickPan: StereoPannerNode | null = null;
  private clickMasterGain: GainNode | null = null;
  private trackGains: Partial<Record<BandTrackId, GainNode>> = {};
  private mixerActive = false;
  private mixerState: BandMixerState = cloneBandMixer(DEFAULT_BAND_MIXER);
  private splitClickChannel = false;
  private masterVol = 0.96;
  private voice: GuitarVoice = 'acoustic';
  private bufferCache = new Map<string, AudioBuffer>();
  private a4 = 440;
  private htmlAudioUnlocked = false;
  private silentAudioEl: HTMLAudioElement | null = null;

  private activateWebAudioSession(): void {
    try {
      const navAny = navigator as unknown as { audioSession?: { type: string } };
      if (navAny.audioSession && navAny.audioSession.type !== 'playback') {
        navAny.audioSession.type = 'playback';
      }
    } catch {
      /* ignore on browsers without navigator.audioSession */
    }
  }

  private wakeIosMediaChannel(): void {
    if (this.htmlAudioUnlocked || typeof document === 'undefined') return;
    try {
      if (!this.silentAudioEl) {
        const el = document.createElement('audio');
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.preload = 'auto';
        el.src = SILENT_WAV_DATA_URI;
        el.volume = 0.01;
        this.silentAudioEl = el;
      }
      const p = this.silentAudioEl.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.htmlAudioUnlocked = true;
        }).catch(() => {
          /* retry on next user tap */
        });
      } else {
        this.htmlAudioUnlocked = true;
      }
    } catch {
      /* ignore */
    }
  }

  private ensureContext(): AudioContext {
    this.activateWebAudioSession();

    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.reverbNode = null;
      this.reverbSend = null;
      this.bandPan = null;
      this.clickPan = null;
      this.clickMasterGain = null;
      this.trackGains = {};
      this.bufferCache.clear();
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;

      this.clickMasterGain = this.ctx.createGain();
      this.clickMasterGain.gain.value = this.masterVol;

      const supportsPan = typeof this.ctx.createStereoPanner === 'function';
      this.bandPan = supportsPan ? this.ctx.createStereoPanner() : null;
      this.clickPan = supportsPan ? this.ctx.createStereoPanner() : null;
      if (this.bandPan) {
        this.bandPan.pan.value = this.splitClickChannel ? -1 : 0;
        this.bandPan.connect(this.ctx.destination);
      }
      if (this.clickPan) {
        this.clickPan.pan.value = this.splitClickChannel ? 1 : 0;
        this.clickPan.connect(this.ctx.destination);
      }

      const bandOut: AudioNode = this.bandPan ?? this.ctx.destination;
      const clickOut: AudioNode = this.clickPan ?? this.ctx.destination;
      this.clickMasterGain.connect(clickOut);

      try {
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 3.5;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.16;

        this.masterGain.connect(this.compressor);
        this.compressor.connect(bandOut);

        // Optional shimmer reverb send (isolated in try/catch so mobile WebViews never fail silently)
        try {
          this.reverbNode = this.createShimmerImpulse(this.ctx, 1.2, 2.9);
          this.reverbSend = this.ctx.createGain();
          this.reverbSend.gain.value = 0.15;
          this.masterGain.connect(this.reverbSend);
          this.reverbSend.connect(this.reverbNode);
          this.reverbNode.connect(this.compressor);
        } catch {
          this.reverbNode = null;
          this.reverbSend = null;
        }
      } catch {
        // Bulletproof direct fallback
        this.masterGain.connect(bandOut);
      }

      // Initialize 7 independent Band Mixer Track Buses (Melody + Guitar1 Lead + Guitar2 Rhythm + Drums + Bass + Piano + Click)
      const ids: BandTrackId[] = ['melody', 'guitar1', 'guitar2', 'drums', 'bass', 'keys', 'click'];
      for (const id of ids) {
        const g = this.ctx.createGain();
        g.connect(id === 'click' ? this.clickMasterGain : this.masterGain);
        this.trackGains[id] = g;
      }
      this.applyMixerGains();
    }

    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private createShimmerImpulse(ctx: AudioContext, seconds: number, decay: number): ConvolverNode {
    const rate = ctx.sampleRate || 44100;
    const len = Math.max(256, Math.floor(rate * seconds));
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

  private getEffectiveTrackGain(id: BandTrackId): number {
    if (!this.mixerActive) return 1.0;
    const ch = this.mixerState[id];
    if (!ch) return 1.0;
    const anySolo = (Object.keys(this.mixerState) as BandTrackId[]).some(
      (k) => k !== 'click' && this.mixerState[k].solo
    );
    if (ch.muted) return 0;
    if (id !== 'click' && anySolo && !ch.solo) return 0;
    return Math.max(0, Math.min(1.3, ch.volume));
  }

  private applyMixerGains(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    (Object.keys(this.trackGains) as BandTrackId[]).forEach((id) => {
      const node = this.trackGains[id];
      if (!node) return;
      node.gain.setTargetAtTime(this.getEffectiveTrackGain(id), now, 0.015);
    });
  }

  /** Activate or update the 6-track Band Mixer (used in PracticePlayerPage stage mode). */
  public setBandMixer(next: BandMixerState, active = true): void {
    this.mixerActive = active;
    this.mixerState = cloneBandMixer(next);
    this.applyMixerGains();
  }

  /** Enable/disable Bandeng-style Stage L/R Split Output: Left = Pure Band Backing, Right = Click Monitor. */
  public setSplitClickChannel(enabled: boolean): void {
    this.splitClickChannel = enabled;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.bandPan) this.bandPan.pan.setTargetAtTime(enabled ? -1 : 0, now, 0.02);
    if (this.clickPan) this.clickPan.pan.setTargetAtTime(enabled ? 1 : 0, now, 0.02);
  }

  /** Reset mixer & stereo panning back to normal balanced stereo when leaving PracticePlayerPage. */
  public resetMixerRouting(): void {
    this.mixerActive = false;
    this.splitClickChannel = false;
    this.applyMixerGains();
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.bandPan) this.bandPan.pan.setTargetAtTime(0, now, 0.02);
      if (this.clickPan) this.clickPan.pan.setTargetAtTime(0, now, 0.02);
    }
  }

  /** Master output volume (0.15..1.4) for live stage / Bluetooth foot-pedal control. */
  public setMasterVolume(vol: number): void {
    this.masterVol = Math.max(0.15, Math.min(1.4, vol));
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain?.gain.setTargetAtTime(this.masterVol, now, 0.02);
      this.clickMasterGain?.gain.setTargetAtTime(this.masterVol, now, 0.02);
    }
  }

  public getMasterVolume(): number {
    return this.masterVol;
  }

  private getTrackBus(id: BandTrackId): AudioNode {
    return this.trackGains[id] ?? (id === 'click' ? this.clickMasterGain : this.masterGain) ?? this.ensureContext().destination;
  }

  public getState(): string {
    return this.ctx?.state ?? 'uninitialized';
  }

  public isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public getAudioTime(): number {
    return this.ensureContext().currentTime;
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

  /**
   * Synchronously wakes iOS CoreAudio + WebKit media playback channel inside a user gesture.
   */
  public unlock(): void {
    this.wakeIosMediaChannel();
    const ctx = this.ensureContext();
    try {
      if (ctx.state !== 'running') {
        void ctx.resume();
      }
      // Play 1-sample silent buffer synchronously inside gesture to unlock iOS WebKit hardware
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
  }

  /**
   * Executes audio node scheduling immediately if running, or right after ctx.resume() resolves
   * so first-tap notes on iOS/Chrome are never silently dropped while transitioning from suspended.
   */
  private withRunningContext(task: (ctx: AudioContext) => void): void {
    this.wakeIosMediaChannel();
    const ctx = this.ensureContext();
    if (ctx.state === 'running') {
      task(ctx);
      return;
    }
    ctx
      .resume()
      .then(() => {
        if (this.ctx && this.ctx.state === 'running') {
          task(this.ctx);
        } else {
          task(ctx);
        }
      })
      .catch(() => {
        try {
          task(ctx);
        } catch {
          /* ignore */
        }
      });
  }

  /**
   * Generate Karplus-Strong plucked string AudioBuffer with deterministic warm excitation.
   */
  private getPluckBuffer(ctx: AudioContext, midi: number, voice: GuitarVoice, muted = false): AudioBuffer {
    const key = `${voice}:${midi}:${muted ? 'm' : 'c'}:${this.a4}`;
    const cached = this.bufferCache.get(key);
    if (cached) return cached;

    const sr = ctx.sampleRate || 44100;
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
    let seed = (Math.imul(midi, 2654435761) ^ Math.imul(voice.charCodeAt(0), 97)) >>> 0;
    const nextRand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };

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
      const apOut = allpassCoeff * (filtered - apPrevOut) + apPrevIn;
      apPrevIn = filtered;
      apPrevOut = apOut;
      ring[ptr] = apOut;
      ptr = (ptr + 1) % N;

      let sample = apOut;
      if (muted && i < sr * 0.16) {
        const buzz = Math.sin(i * 0.38) * Math.exp(-i / (sr * 0.045)) * 0.18;
        sample = sample * 0.65 + buzz;
      }
      if (i > length - 800) {
        sample *= (length - i) / 800;
      }
      out[i] = sample;
    }

    // Normalize peak to strong, clear phone-speaker level (~0.88)
    let peak = 0;
    for (let i = 0; i < length; i++) {
      const a = Math.abs(out[i]);
      if (a > peak) peak = a;
    }
    if (peak > 0.0001) {
      const scale = (muted ? 0.52 : 0.88) / peak;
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
      track?: 'guitar1' | 'guitar2';
    }
  ): void {
    const voice = options?.voice ?? this.voice;
    const profile = VOICE_PROFILES[voice];
    const delaySec = Math.max(0, options?.delaySec ?? 0);
    const volume = options?.volume ?? 0.72;
    const muted = options?.muted ?? false;
    const pan = options?.pan;
    const trackBusId: BandTrackId = options?.track ?? 'guitar1';

    this.withRunningContext((ctx) => {
      const startTime = ctx.currentTime + delaySec;
      const buffer = this.getPluckBuffer(ctx, midi, voice, muted);

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'peaking';
      bodyFilter.frequency.value = profile.bodyFreq;
      bodyFilter.Q.value = profile.bodyQ;
      bodyFilter.gain.value = profile.bodyGain;

      const gain = ctx.createGain();
      gain.gain.value = volume;

      src.connect(bodyFilter);
      bodyFilter.connect(gain);

      const target = this.getTrackBus(trackBusId);
      if (typeof ctx.createStereoPanner === 'function' && pan !== undefined && !this.splitClickChannel) {
        try {
          const panner = ctx.createStereoPanner();
          panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
          gain.connect(panner);
          panner.connect(target);
        } catch {
          gain.connect(target);
        }
      } else {
        gain.connect(target);
      }

      src.start(startTime);
    });
  }

  public playStringFret(
    stringIndex: number, // 0 = 6E (low), 5 = 1E (high)
    fret: number,
    options?: { delaySec?: number; volume?: number; voice?: GuitarVoice; muted?: boolean; track?: 'guitar1' | 'guitar2' }
  ): void {
    const base = OPEN_STRING_MIDI[stringIndex] ?? 40;
    const pan = ((stringIndex - 2.5) / 3) * 0.25;
    this.playNote(base + Math.max(0, fret), { ...options, pan });
  }

  public strumChord(
    frets: readonly number[],
    options?: {
      direction?: 'down' | 'up';
      spreadSec?: number;
      volume?: number;
      voice?: GuitarVoice;
      delaySec?: number;
      capo?: number;
      mutedStringIndex?: number;
      track?: 'guitar1' | 'guitar2';
      mutedAll?: boolean;
    }
  ): void {
    const dir = options?.direction ?? 'down';
    const spread = options?.spreadSec ?? 0.028;
    const baseDelay = options?.delaySec ?? 0;
    const capo = options?.capo ?? 0;
    const vol = options?.volume ?? 0.62;

    const indices = dir === 'down' ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0];
    let step = 0;
    for (const sIdx of indices) {
      const fret = frets[sIdx];
      if (fret === undefined || fret < 0) continue;
      const isMutedDemo = options?.mutedAll || options?.mutedStringIndex === sIdx;
      this.playStringFret(sIdx, fret + capo, {
        delaySec: baseDelay + step * spread,
        volume: vol * (dir === 'down' ? 1 - step * 0.035 : 0.94),
        voice: options?.voice,
        muted: isMutedDemo,
        track: options?.track,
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
      volume: options?.volume ?? 0.68,
      voice: options?.voice,
      capo: options?.capo ?? 0,
    });
  }

  /**
   * Percussive guitar chuck / Funk left-hand muted scratch ("切音 / 护弦哑音").
   */
  public playMutedStrum(
    frets: readonly number[],
    options?: { direction?: 'down' | 'up'; volume?: number; voice?: GuitarVoice; style?: 'chuck' | 'palm' }
  ): void {
    const dir = options?.direction ?? 'down';
    const vol = options?.volume ?? 0.56;
    const style = options?.style ?? 'chuck';
    const indices = dir === 'down' ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0];
    let step = 0;
    for (const sIdx of indices) {
      const fret = frets[sIdx];
      if (fret === undefined || fret < 0) continue;
      if (style === 'palm' && sIdx > 3) continue;
      this.playStringFret(sIdx, Math.max(0, fret), {
        delaySec: step * 0.008,
        volume: vol * (style === 'palm' ? 0.78 : 0.64),
        voice: options?.voice,
        muted: true,
      });
      step++;
    }
    if (style === 'chuck') {
      this.playPercussiveSlap(vol * 0.52);
    }
  }

  /**
   * Acoustic fingerstyle thumb-slap / percussive string hit ("拍弦").
   */
  public playPercussiveSlap(volume = 0.62): void {
    this.withRunningContext((ctx) => {
      const t = ctx.currentTime;
      const target = this.masterGain ?? ctx.destination;
      // Short crisp filtered noise burst + low wood thump
      const len = Math.max(128, Math.floor((ctx.sampleRate || 44100) * 0.055));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.24));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 0.9;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(Math.min(1, volume * 0.85), t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(target);
      noise.start(t);

      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(165, t);
      thump.frequency.exponentialRampToValueAtTime(62, t + 0.045);
      tGain.gain.setValueAtTime(Math.min(1, volume * 0.55), t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      thump.connect(tGain);
      tGain.connect(target);
      thump.start(t);
      thump.stop(t + 0.06);
    });
  }

  /**
   * Natural bell-like harmonic chime at fret 12 (+12 st), fret 7 (+19 st), or fret 5 (+24 st).
   */
  public playHarmonic(
    stringIndex: number,
    fret: 5 | 7 | 12,
    options?: { volume?: number; delaySec?: number }
  ): void {
    const base = OPEN_STRING_MIDI[stringIndex] ?? 40;
    const shift = fret === 12 ? 12 : fret === 7 ? 19 : 24;
    const freq = midiToFreq(base + shift, this.a4);
    const vol = options?.volume ?? 0.65;
    const delaySec = Math.max(0, options?.delaySec ?? 0);

    this.withRunningContext((ctx) => {
      const t = ctx.currentTime + delaySec;
      const target = this.masterGain ?? ctx.destination;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const ovGain = ctx.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      overtone.frequency.setValueAtTime(freq * 2, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol * 0.65, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.85);
      ovGain.gain.setValueAtTime(0.001, t);
      ovGain.gain.linearRampToValueAtTime(vol * 0.14, t + 0.005);
      ovGain.gain.exponentialRampToValueAtTime(0.0006, t + 0.45);
      osc.connect(gain);
      overtone.connect(ovGain);
      gain.connect(target);
      ovGain.connect(target);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + 1.9);
      overtone.stop(t + 0.5);
    });
  }

  /**
   * Studio-grade 6-voice metronome synthesizer tuned to cut cleanly through iPhone/Android speakers.
   * Supports 4 accent tiers (strong / medium / normal / sub) and 6 percussion voices.
   */
  public playMetronomeClick(
    accent: MetronomeAccent,
    tone: MetronomeTone = 'wood',
    volume = 0.78,
    delaySec = 0
  ): void {
    this.withRunningContext((ctx) => {
      const t = ctx.currentTime + Math.max(0, delaySec);
      const target = this.getTrackBus('click');
      const tierMult =
        accent === 'strong' ? 1.0 : accent === 'medium' ? 0.82 : accent === 'normal' ? 0.68 : 0.4;
      const vol = Math.min(1, volume * tierMult);

      if (tone === 'wood') {
        // Warm resonant marimba/clave woodblock with crisp wooden transient
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        const f =
          accent === 'strong' ? 1320 : accent === 'medium' ? 1050 : accent === 'normal' ? 880 : 660;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.58, t + 0.042);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(f * 2.42, t);
        const otGain = ctx.createGain();
        otGain.gain.setValueAtTime(vol * 0.24, t);
        otGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.018);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.062);

        osc.connect(gain);
        overtone.connect(otGain);
        otGain.connect(gain);
        gain.connect(target);
        osc.start(t);
        overtone.start(t);
        osc.stop(t + 0.068);
        overtone.stop(t + 0.025);
      } else if (tone === 'mech') {
        // Authentic Wittner mechanical wooden pendulum tick-tock click
        const bufLen = Math.floor(ctx.sampleRate * 0.022);
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.0038));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(
          accent === 'strong' ? 2400 : accent === 'medium' ? 1850 : accent === 'normal' ? 1550 : 1200,
          t
        );
        bp.Q.value = 3.2;

        const body = ctx.createOscillator();
        body.type = 'triangle';
        const bf = accent === 'strong' ? 980 : accent === 'medium' ? 760 : accent === 'normal' ? 640 : 520;
        body.frequency.setValueAtTime(bf, t);
        body.frequency.exponentialRampToValueAtTime(bf * 0.45, t + 0.025);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vol * 0.95, t + 0.0015);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);

        noise.connect(bp);
        bp.connect(g);
        body.connect(g);
        g.connect(target);
        noise.start(t);
        body.start(t);
        noise.stop(t + 0.026);
        body.stop(t + 0.036);
      } else if (tone === 'cowbell') {
        // Classic band-rehearsal metallic 808-style dual-square cowbell
        const baseF = accent === 'strong' ? 587 : accent === 'medium' ? 520 : accent === 'normal' ? 470 : 410;
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'square';
        o2.type = 'square';
        o1.frequency.setValueAtTime(baseF, t);
        o2.frequency.setValueAtTime(baseF * 1.482, t);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = baseF * 1.5;
        bp.Q.value = 2.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vol * 0.56, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);

        o1.connect(bp);
        o2.connect(bp);
        bp.connect(g);
        g.connect(target);
        o1.start(t);
        o2.start(t);
        o1.stop(t + 0.095);
        o2.stop(t + 0.095);
      } else if (tone === 'hihat') {
        // Crisp studio closed hi-hat / shaker chick
        const dur = accent === 'strong' ? 0.068 : 0.042;
        const bufLen = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (dur * 0.28)));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(accent === 'strong' ? 5200 : 6800, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol * 0.88, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        src.connect(hp);
        hp.connect(g);
        g.connect(target);
        src.start(t);
        src.stop(t + dur + 0.005);
      } else if (tone === 'beep') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const f =
          accent === 'strong' ? 1568 : accent === 'medium' ? 1245 : accent === 'normal' ? 1046 : 784;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(vol * 0.82, t + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.072);
        osc.connect(gain);
        gain.connect(target);
        osc.start(t);
        osc.stop(t + 0.078);
      } else {
        // Crisp acoustic stick/rimshot click with short crack transient
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const f = accent === 'strong' ? 1220 : accent === 'medium' ? 960 : accent === 'normal' ? 820 : 620;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(320, t + 0.042);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.058);
        osc.connect(gain);
        gain.connect(target);
        osc.start(t);
        osc.stop(t + 0.064);
      }
    });
  }

  /** Pleasant warm harmonic chime played when a guitar string locks in tune */
  public playInTuneChime(volume = 0.36): void {
    this.withRunningContext((ctx) => {
      const t = ctx.currentTime;
      const target = this.masterGain ?? ctx.destination;
      [880, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.055);
        gain.gain.setValueAtTime(0.001, t + idx * 0.055);
        gain.gain.linearRampToValueAtTime(volume * (idx === 0 ? 0.55 : 0.42), t + idx * 0.055 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + idx * 0.055 + 0.34);
        osc.connect(gain);
        gain.connect(target);
        osc.start(t + idx * 0.055);
        osc.stop(t + idx * 0.055 + 0.36);
      });
    });
  }

  /**
   * Spoken Chinese/English Count-In ("一、二、三、四" / "One, Two, Three, Four") + click track sync cue.
   * Always fires a tight click on the `click` bus (so L/R stage monitor hears millisecond timing).
   */
  public playSpokenCountIn(beatNumber1Based: number, mode: CountInVoiceMode, totalBeats = 4): void {
    const accent: MetronomeAccent = beatNumber1Based === 1 ? 'strong' : 'normal';
    this.playMetronomeClick(accent, 'wood', mode === 'click' ? 0.86 : 0.42);
    if (mode === 'click' || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const zhWords = ['一', '二', '三', '四', '五', '六'];
      const enWords = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
      const idx = Math.max(0, Math.min(totalBeats - 1, beatNumber1Based - 1));
      const word = mode === 'zh' ? zhWords[idx] || String(beatNumber1Based) : enWords[idx] || String(beatNumber1Based);
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(word);
      utt.lang = mode === 'zh' ? 'zh-CN' : 'en-US';
      utt.rate = mode === 'zh' ? 1.45 : 1.35;
      utt.pitch = beatNumber1Based === 1 ? 1.15 : 1.0;
      utt.volume = Math.min(1, this.masterVol);
      window.speechSynthesis.speak(utt);
    } catch {
      /* ignore speech synthesis errors on restricted WebViews */
    }
  }

  /**
   * Full 7-Track Virtual Band Step Engine (Melody + Guitar 1 Lead + Guitar 2 Rhythm + Drums + Electric Bass + Piano):
   * Every instrument routes to its own real-time Band Mixer GainNode (`melody`, `guitar1`, `guitar2`, `drums`, `bass`, `keys`),
   * matching Bandeng Music's independent stem mixing (mute/solo/fader per instrument).
   */
  public playBandBeat(params: {
    rootMidi: number;
    beatInBar: number; // 0..3 (or 0..2 in 3/4)
    beatsPerBar?: number;
    style: BackingStyle;
    isMinor?: boolean;
    isSectionStart?: boolean;
    beatSec?: number;
    chordFrets?: readonly number[];
    capo?: number;
    melodyNoteMidi?: number | null;
    isRestBar?: boolean;
  }): void {
    const {
      rootMidi,
      beatInBar,
      beatsPerBar = 4,
      style,
      isMinor = false,
      isSectionStart = false,
      beatSec = 0.65,
      chordFrets,
      capo = 0,
      melodyNoteMidi,
      isRestBar = false,
    } = params;

    // ---- 0. RHYTHM GUITAR 2 TRACK (Electric/Acoustic Chord Comping & Strum on its own `guitar2` bus!) ----
    if (chordFrets && this.getEffectiveTrackGain('guitar2') > 0.005) {
      const g2Voice: GuitarVoice = style === 'rock' || style === 'blues' ? 'electric' : this.voice;
      if (style === 'rock') {
        // Driving 8th-note rhythm guitar chugs + accented downstrokes
        this.strumChord(chordFrets, {
          direction: 'down',
          spreadSec: 0.012,
          volume: beatInBar === 0 || beatInBar === 2 ? 0.36 : 0.24,
          voice: g2Voice,
          capo,
          track: 'guitar2',
          mutedAll: beatInBar === 1 || beatInBar === 3,
        });
        this.strumChord(chordFrets, {
          direction: 'up',
          spreadSec: 0.012,
          delaySec: beatSec * 0.5,
          volume: 0.2,
          voice: g2Voice,
          capo,
          track: 'guitar2',
          mutedAll: beatInBar !== 3,
        });
      } else if (beatsPerBar === 3) {
        if (beatInBar === 0) {
          this.strumChord(chordFrets, { direction: 'down', spreadSec: 0.018, volume: 0.34, voice: g2Voice, capo, track: 'guitar2' });
        } else {
          this.strumChord(chordFrets, { direction: 'up', spreadSec: 0.016, volume: 0.22, voice: g2Voice, capo, track: 'guitar2' });
        }
      } else {
        // Pop / Folk / Jazz groove comping (Beat 1 down, Beat 2+ up, Beat 3 chuck/down, Beat 4+ up)
        if (beatInBar === 0) {
          this.strumChord(chordFrets, { direction: 'down', spreadSec: 0.02, volume: 0.34, voice: g2Voice, capo, track: 'guitar2' });
        } else if (beatInBar === 1) {
          this.strumChord(chordFrets, { direction: 'down', spreadSec: 0.014, volume: 0.22, voice: g2Voice, capo, track: 'guitar2', mutedAll: true });
          this.strumChord(chordFrets, { direction: 'up', spreadSec: 0.016, delaySec: beatSec * 0.5, volume: 0.24, voice: g2Voice, capo, track: 'guitar2' });
        } else if (beatInBar === 2) {
          this.strumChord(chordFrets, { direction: 'up', spreadSec: 0.016, delaySec: beatSec * 0.5, volume: 0.24, voice: g2Voice, capo, track: 'guitar2' });
        } else if (beatInBar === 3) {
          this.strumChord(chordFrets, { direction: 'down', spreadSec: 0.016, volume: 0.26, voice: g2Voice, capo, track: 'guitar2' });
          this.strumChord(chordFrets, { direction: 'up', spreadSec: 0.015, delaySec: beatSec * 0.5, volume: 0.22, voice: g2Voice, capo, track: 'guitar2' });
        }
      }
    }

    this.withRunningContext((ctx) => {
      const t = ctx.currentTime;
      const drumsBus = this.getTrackBus('drums');
      const bassBus = this.getTrackBus('bass');
      const keysBus = this.getTrackBus('keys');
      const melodyBus = this.getTrackBus('melody');

      // ---- 1. DRUMS TRACK (Kick + Snare + 8th Hi-Hat + Section Crash) ----
      if (this.getEffectiveTrackGain('drums') > 0.005) {
        const playKick = (at: number, gainVal: number) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(148, at);
          osc.frequency.exponentialRampToValueAtTime(46, at + 0.11);
          g.gain.setValueAtTime(gainVal, at);
          g.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
          osc.connect(g);
          g.connect(drumsBus);
          osc.start(at);
          osc.stop(at + 0.19);
        };

        const playSnare = (at: number, gainVal: number) => {
          const dur = 0.14;
          const len = Math.floor(ctx.sampleRate * dur);
          const nBuf = ctx.createBuffer(1, len, ctx.sampleRate);
          const nd = nBuf.getChannelData(0);
          for (let i = 0; i < len; i++) nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.042));
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = nBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1850;
          bp.Q.value = 0.9;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(gainVal * 0.65, at);
          ng.gain.exponentialRampToValueAtTime(0.001, at + dur);
          nSrc.connect(bp);
          bp.connect(ng);
          ng.connect(drumsBus);
          nSrc.start(at);
          nSrc.stop(at + dur + 0.01);

          const body = ctx.createOscillator();
          const bg = ctx.createGain();
          body.type = 'triangle';
          body.frequency.setValueAtTime(210, at);
          body.frequency.exponentialRampToValueAtTime(125, at + 0.06);
          bg.gain.setValueAtTime(gainVal * 0.45, at);
          bg.gain.exponentialRampToValueAtTime(0.001, at + 0.085);
          body.connect(bg);
          bg.connect(drumsBus);
          body.start(at);
          body.stop(at + 0.09);
        };

        const playHat = (at: number, gainVal: number, open = false) => {
          const dur = open ? 0.18 : 0.045;
          const len = Math.floor(ctx.sampleRate * dur);
          const hBuf = ctx.createBuffer(1, len, ctx.sampleRate);
          const hd = hBuf.getChannelData(0);
          for (let i = 0; i < len; i++) hd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (open ? 0.075 : 0.015)));
          const src = ctx.createBufferSource();
          src.buffer = hBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = open ? 5600 : 7200;
          const g = ctx.createGain();
          g.gain.setValueAtTime(gainVal, at);
          g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
          src.connect(hp);
          hp.connect(g);
          g.connect(drumsBus);
          src.start(at);
          src.stop(at + dur + 0.01);
        };

        // Beat pattern per style
        if (beatInBar === 0) {
          playKick(t, 0.72);
          if (isSectionStart) playHat(t, 0.34, true); // section crash/open hat accent
        }
        if (beatsPerBar === 4) {
          if (beatInBar === 1 || beatInBar === 3) playSnare(t, 0.54);
          if (beatInBar === 2) playKick(t, style === 'rock' ? 0.66 : 0.55);
          if (style === 'rock' && beatInBar === 2) playKick(t + beatSec * 0.5, 0.44);
          playHat(t, beatInBar === 0 ? 0.24 : 0.18, false);
          playHat(t + beatSec * 0.5, 0.13, false);
        } else {
          // 3/4 Waltz groove
          if (beatInBar === 1 || beatInBar === 2) playSnare(t, 0.34);
          playHat(t, 0.18, false);
        }
      }

      // ---- 2. ELECTRIC BASS TRACK (Warm Pluck: Root -> 5th -> Octave / Approach) ----
      if (this.getEffectiveTrackGain('bass') > 0.005) {
        const shouldPlayBass =
          beatInBar === 0 ||
          beatInBar === 2 ||
          (style === 'rock' && (beatInBar === 1 || beatInBar === 3)) ||
          (style === 'jazz');
        if (shouldPlayBass) {
          let bMidi = rootMidi - 12;
          while (bMidi < 28) bMidi += 12; // stay above low E1 (41Hz)
          while (bMidi > 45) bMidi -= 12;
          if (beatInBar === 2) bMidi += 7; // classic root-fifth groove
          else if (beatInBar === 3 && style === 'jazz') bMidi += isMinor ? 3 : 4;

          const osc = ctx.createOscillator();
          const sub = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          sub.type = 'sine';
          const freq = midiToFreq(bMidi, this.a4);
          osc.frequency.setValueAtTime(freq, t);
          sub.frequency.setValueAtTime(freq, t);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(680, t);
          lp.frequency.exponentialRampToValueAtTime(220, t + Math.min(0.45, beatSec * 0.85));
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(beatInBar === 0 ? 0.42 : 0.3, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.75, beatSec * 1.15));

          osc.connect(lp);
          sub.connect(lp);
          lp.connect(g);
          g.connect(bassBus);
          osc.start(t);
          sub.start(t);
          const stopAt = t + Math.min(0.78, beatSec * 1.2);
          osc.stop(stopAt);
          sub.stop(stopAt);
        }
      }

      // ---- 3. RHODES ELECTRIC PIANO KEYS TRACK ----
      if (this.getEffectiveTrackGain('keys') > 0.005) {
        const shouldPad = beatInBar === 0 || (style === 'pop' && beatInBar === 2);
        if (shouldPad) {
          const ivs = isMinor ? [0, 3, 7, 10] : [0, 4, 7, 11];
          let baseK = rootMidi;
          while (baseK < 55) baseK += 12;
          while (baseK > 66) baseK -= 12;
          const hold = beatInBar === 0 ? Math.min(1.8, beatSec * 2.1) : Math.min(1.2, beatSec * 1.4);
          ivs.forEach((semi, idx) => {
            const osc = ctx.createOscillator();
            const tine = ctx.createOscillator();
            const g = ctx.createGain();
            const f = midiToFreq(baseK + semi, this.a4);
            osc.type = 'sine';
            tine.type = 'triangle';
            osc.frequency.setValueAtTime(f, t + idx * 0.014);
            tine.frequency.setValueAtTime(f * 2, t + idx * 0.014);
            const tg = ctx.createGain();
            tg.gain.setValueAtTime(0.045, t + idx * 0.014);
            tg.gain.exponentialRampToValueAtTime(0.0008, t + idx * 0.014 + 0.14);

            g.gain.setValueAtTime(0.001, t + idx * 0.014);
            g.gain.linearRampToValueAtTime(0.11, t + idx * 0.014 + 0.018);
            g.gain.exponentialRampToValueAtTime(0.0008, t + idx * 0.014 + hold);
            osc.connect(g);
            tine.connect(tg);
            tg.connect(g);
            g.connect(keysBus);
            osc.start(t + idx * 0.014);
            tine.start(t + idx * 0.014);
            osc.stop(t + idx * 0.014 + hold + 0.03);
            tine.stop(t + idx * 0.014 + 0.18);
          });
        }
      }

      // ---- 4. LEAD MELODY GUIDE TRACK (Silent during vocal rest bars like Intro `0 0 0 0`!) ----
      if (!isRestBar && this.getEffectiveTrackGain('melody') > 0.005) {
        const melodyStep = isMinor ? [12, 15, 19, 15] : [12, 16, 19, 16];
        const semi = melodyStep[beatInBar % melodyStep.length];
        let mMidi =
          typeof melodyNoteMidi === 'number' && melodyNoteMidi > 0
            ? melodyNoteMidi
            : rootMidi + semi;
        while (mMidi < 64) mMidi += 12;
        while (mMidi > 81) mMidi -= 12;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const g = ctx.createGain();
        const og = ctx.createGain();
        osc.type = 'triangle';
        overtone.type = 'sine';
        const f = midiToFreq(mMidi, this.a4);
        osc.frequency.setValueAtTime(f, t);
        overtone.frequency.setValueAtTime(f * 2, t);
        og.gain.setValueAtTime(0.05, t);
        og.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.2, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, t + Math.min(0.58, beatSec * 0.88));
        osc.connect(g);
        overtone.connect(og);
        og.connect(g);
        g.connect(melodyBus);
        osc.start(t);
        overtone.start(t);
        osc.stop(t + Math.min(0.62, beatSec * 0.92));
        overtone.stop(t + 0.2);
      }
    });
  }

  public playBackingBeat(
    rootMidi: number,
    beatInBar: number,
    style: BackingStyle,
    volume = 0.62,
    isMajor = false
  ): void {
    this.withRunningContext((ctx) => {
      const t = ctx.currentTime;
      const target = this.masterGain ?? ctx.destination;

      if (beatInBar === 0 || (beatInBar === 2 && style !== 'jazz')) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(140, t);
        kick.frequency.exponentialRampToValueAtTime(48, t + 0.12);
        kGain.gain.setValueAtTime(volume * 0.78, t);
        kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        kick.connect(kGain);
        kGain.connect(target);
        kick.start(t);
        kick.stop(t + 0.17);
      }

      if (beatInBar === 1 || beatInBar === 3) {
        this.playMetronomeClick('normal', 'rim', volume * 0.68);
      }

      const bassMidi = beatInBar === 2 ? rootMidi + 7 : rootMidi;
      if (beatInBar === 0 || beatInBar === 2 || style === 'jazz') {
        const bass = ctx.createOscillator();
        const bGain = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 420;
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(midiToFreq(bassMidi - 12, this.a4), t);
        bGain.gain.setValueAtTime(volume * 0.5, t);
        bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        bass.connect(lp);
        lp.connect(bGain);
        bGain.connect(target);
        bass.start(t);
        bass.stop(t + 0.44);
      }

      const shouldComp =
        style === 'jazz' || style === 'blues'
          ? beatInBar === 1 || beatInBar === 3
          : beatInBar === 0 || beatInBar === 2;
      if (shouldComp) {
        const quality =
          style === 'blues'
            ? [0, 4, 7, 10]
            : style === 'jazz'
              ? isMajor
                ? [0, 4, 7, 11]
                : [0, 3, 7, 10]
              : isMajor
                ? [0, 4, 7]
                : [0, 3, 7];
        quality.forEach((semi, idx) => {
          this.playNote(rootMidi + 12 + semi, {
            delaySec: idx * 0.015,
            volume: volume * 0.32,
            voice: style === 'rock' ? 'electric' : this.voice,
          });
        });
      }
    });
  }
}

export const guitarSynth = new GuitarSynthEngine();
