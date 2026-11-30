export type SoundscapeMode = 'gallery' | 'rain' | 'breeze';

export interface SoundscapePresetMeta {
  id: SoundscapeMode;
  nameZh: string;
  subtitleEn: string;
}

export const SOUNDSCAPE_PRESETS: SoundscapePresetMeta[] = [
  { id: 'gallery', nameZh: '展厅静谧空气声', subtitleEn: 'GALERIE ROOM TONE' },
  { id: 'rain', nameZh: '瑞士细雨玻璃窗', subtitleEn: 'ALPINE RAIN' },
  { id: 'breeze', nameZh: '松林微风谐音', subtitleEn: 'BREEZE & CHIME' },
];

export interface SoundscapeState {
  playing: boolean;
  mode: SoundscapeMode;
  volume: number;
}

const CHANGE_EVENT = 'lightning:soundscape-change';

type NavigatorWithAudioSession = Navigator & {
  audioSession?: { type: string };
};

export function ensureIosPlaybackSession(): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as NavigatorWithAudioSession;
  if (nav.audioSession && nav.audioSession.type !== 'playback') {
    try {
      nav.audioSession.type = 'playback';
    } catch {
      // ignore unsupported environments
    }
  }
}

let silentWavUrl: string | null = null;
let silentBridgeAudio: HTMLAudioElement | null = null;
let iosAudioUnlocked = false;
let lifecycleListenersBound = false;

function createSilentWavBlobUrl(): string {
  // 0.25s @ 8kHz 8-bit mono unsigned PCM silence (0x80) inside a standard 44-byte RIFF/WAVE header
  const numSamples = 2000;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeAscii(36, 'data');
  view.setUint32(40, numSamples, true);
  new Uint8Array(buffer, 44).fill(0x80);
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

function getSilentBridgeAudio(): HTMLAudioElement | null {
  if (typeof document === 'undefined') return null;
  if (!silentBridgeAudio) {
    if (!silentWavUrl) {
      silentWavUrl = createSilentWavBlobUrl();
    }
    const audio = new Audio(silentWavUrl);
    audio.loop = true;
    audio.muted = false;
    audio.volume = 0.01;
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.setAttribute('x-webkit-airplay', 'deny');
    silentBridgeAudio = audio;
  }
  return silentBridgeAudio;
}

export function isIosAudioUnlocked(): boolean {
  return iosAudioUnlocked;
}

class AmbientSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private lfoOsc: OscillatorNode | null = null;
  private loopTimer: number | null = null;

  private playing = false;
  private mode: SoundscapeMode = 'gallery';
  private volume = 0.36;

  getState(): SoundscapeState {
    return {
      playing: this.playing,
      mode: this.mode,
      volume: this.volume,
    };
  }

  private emit(): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: this.getState() }));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    ensureIosPlaybackSession();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private teardownGraph(immediate = false): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    const ctx = this.ctx;
    const oldMaster = this.masterGain;
    const oldNoise = this.noiseSource;
    const oldOscs = [...this.padOscs];
    const oldLfo = this.lfoOsc;

    this.masterGain = null;
    this.noiseSource = null;
    this.padOscs = [];
    this.lfoOsc = null;

    if (!ctx || !oldMaster) return;

    const now = ctx.currentTime;
    const stopDelay = immediate ? 0.02 : 0.26;
    try {
      oldMaster.gain.cancelScheduledValues(now);
      oldMaster.gain.setValueAtTime(oldMaster.gain.value, now);
      oldMaster.gain.linearRampToValueAtTime(0.0001, now + stopDelay);
    } catch {
      // ignore teardown race
    }

    window.setTimeout(() => {
      try {
        oldNoise?.stop();
        oldNoise?.disconnect();
      } catch {}
      oldOscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {}
      });
      try {
        oldLfo?.stop();
        oldLfo?.disconnect();
      } catch {}
      try {
        oldMaster.disconnect();
      } catch {}
    }, stopDelay * 1000 + 40);
  }

  private buildGraph(mode: SoundscapeMode): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    this.teardownGraph(true);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createPinkNoiseBuffer(ctx, 4);
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();

    if (mode === 'gallery') {
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      filter.Q.value = 0.6;
      noiseGain.gain.value = 0.34;

      const freqs = [130.81, 196.0, 293.66];
      const padVols = [0.045, 0.032, 0.018];
      freqs.forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
          osc.frequency.value = hz;
          g.gain.value = padVols[idx];
          osc.connect(g);
          g.connect(master);
          osc.start();
          this.padOscs.push(osc);
        });
      } else if (mode === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.45;
        noiseGain.gain.value = 0.52;

        this.loopTimer = window.setInterval(() => {
          if (!this.ctx || !this.masterGain || !this.playing) return;
          if (Math.random() > 0.65) return;
          const now = this.ctx.currentTime;
          const drop = this.ctx.createOscillator();
          const dropGain = this.ctx.createGain();
          const pitch = 900 + Math.random() * 1400;
          drop.type = 'sine';
          drop.frequency.setValueAtTime(pitch, now);
          drop.frequency.exponentialRampToValueAtTime(pitch * 0.58, now + 0.08);
          dropGain.gain.setValueAtTime(0.0001, now);
          dropGain.gain.linearRampToValueAtTime(0.025 + Math.random() * 0.02, now + 0.01);
          dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
          drop.connect(dropGain);
          dropGain.connect(this.masterGain);
          drop.start(now);
          drop.stop(now + 0.12);
        }, 420);
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 460;
        filter.Q.value = 1.4;
        noiseGain.gain.value = 0.42;

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 240;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.lfoOsc = lfo;

        const windPad = ctx.createOscillator();
        const windGain = ctx.createGain();
        windPad.type = 'triangle';
        windPad.frequency.value = 220;
        windGain.gain.value = 0.018;
        windPad.connect(windGain);
        windGain.connect(master);
        windPad.start();
        this.padOscs.push(windPad);
      }

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();
    this.noiseSource = noise;

    const now = ctx.currentTime;
    master.gain.linearRampToValueAtTime(Math.max(0.02, this.volume * 0.85), now + 0.45);
    return true;
  }

  resumeContextIfNeeded(): void {
    if (this.ctx && this.playing && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
  }

  start(mode?: SoundscapeMode): boolean {
    if (mode) this.mode = mode;

    ensureIosPlaybackSession();
    void unlockIosSilentModePlayback();
    this.playing = true;
    const ok = this.buildGraph(this.mode);
    if (!ok || !this.ctx) {
      this.playing = false;
      this.emit();
      return false;
    }

    if (this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }

    this.emit();
    return true;
  }

  stop(): void {
    this.playing = false;
    this.teardownGraph(false);
    this.emit();
  }

  toggle(mode?: SoundscapeMode): boolean {
    if (mode && mode !== this.mode) {
      return this.start(mode);
    }
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start(this.mode);
  }

  setMode(mode: SoundscapeMode): void {
    this.mode = mode;
    if (this.playing) {
      this.start(mode);
    } else {
      this.emit();
    }
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0.05, Math.min(1, vol));
    if (this.ctx && this.masterGain && this.playing) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.85, now + 0.08);
    }
    this.emit();
  }
}

const engine = new AmbientSoundscapeEngine();

function bindLifecycleKeepalive(): void {
  if (lifecycleListenersBound || typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }
  lifecycleListenersBound = true;

  const restoreSession = () => {
    if (document.visibilityState === 'hidden') return;
    if (!iosAudioUnlocked && !engine.getState().playing) return;
    ensureIosPlaybackSession();
    const audio = getSilentBridgeAudio();
    if (audio && audio.paused) {
      void audio.play().catch(() => {});
    }
    engine.resumeContextIfNeeded();
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (silentBridgeAudio && !silentBridgeAudio.paused) {
        silentBridgeAudio.pause();
      }
    } else {
      restoreSession();
    }
  });
  window.addEventListener('pageshow', restoreSession);
}

export async function unlockIosSilentModePlayback(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  ensureIosPlaybackSession();
  bindLifecycleKeepalive();

  engine.resumeContextIfNeeded();
  const audio = getSilentBridgeAudio();
  if (!audio) return false;

  try {
    await audio.play();
    iosAudioUnlocked = true;
    engine.resumeContextIfNeeded();
    return true;
  } catch {
    return false;
  }
}

export function getSoundscapeState(): SoundscapeState {
  return engine.getState();
}

export function startSoundscape(mode?: SoundscapeMode): boolean {
  return engine.start(mode);
}

export function stopSoundscape(): void {
  engine.stop();
}

export function pauseForExternalAudio(): void {
  engine.stop();
}

export function toggleSoundscape(mode?: SoundscapeMode): boolean {
  return engine.toggle(mode);
}

export function setSoundscapeMode(mode: SoundscapeMode): void {
  engine.setMode(mode);
}

export function setSoundscapeVolume(volume: number): void {
  engine.setVolume(volume);
}

export function onSoundscapeChange(callback: (state: SoundscapeState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<SoundscapeState>).detail;
    callback(detail ?? engine.getState());
  };
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}
