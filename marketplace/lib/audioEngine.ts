import type { Beat, SynthConfig } from './types';

export interface AudioLevels {
  bass: number;
  mid: number;
  high: number;
}

export interface PlaybackProgress {
  cur: number;
  dur: number;
  ratio: number;
}

class BeatAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  public freqData: Uint8Array<ArrayBuffer> = new Uint8Array(64);
  private volume = 0.8;

  public currentBeat: Beat | null = null;
  public isPlaying = false;
  private step = 0;
  private nextNoteTime = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private elapsed = 0;
  private duration = 32;

  private htmlAudio: HTMLAudioElement | null = null;
  private htmlSource: MediaElementAudioSourceNode | null = null;

  public ambientOn = false;
  private ambientGain: GainNode | null = null;
  private ambientOscs: OscillatorNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 18000;
    this.filter.Q.value = 1.2;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.filter.connect(comp);
    comp.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    return this.ctx;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public setHoverMuffle(active: boolean): void {
    if (!this.ctx || !this.filter) return;
    const target = active ? 360 : 18000;
    this.filter.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.16);
  }

  public toggleAmbient(): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.filter) return false;

    if (this.ambientOn) {
      this.ambientOn = false;
      if (this.ambientGain) {
        this.ambientGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.35);
      }
      return false;
    }

    this.ambientOn = true;
    if (!this.ambientGain) {
      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0.0001;
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 520;
      this.ambientGain.connect(ambFilter);
      ambFilter.connect(this.filter);

      [55, 82.41, 110.2, 164.81].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.22 : 0.09;
        osc.connect(g);
        g.connect(this.ambientGain!);
        osc.start();
        this.ambientOscs.push(osc);
      });
    }
    this.ambientGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.5);
    return true;
  }

  public playBeat(beat: Beat): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.filter) return false;

    if (this.currentBeat && this.currentBeat.id === beat.id && this.isPlaying) {
      this.pause();
      return false;
    }

    this.stopInternal();
    this.currentBeat = beat;
    this.isPlaying = true;
    this.elapsed = 0;

    if (this.ambientOn) {
      this.toggleAmbient();
    }

    if (beat.audioUrl) {
      this.htmlAudio = new Audio(beat.audioUrl);
      this.htmlAudio.crossOrigin = 'anonymous';
      this.htmlAudio.loop = true;
      this.htmlSource = ctx.createMediaElementSource(this.htmlAudio);
      this.htmlSource.connect(this.filter);
      void this.htmlAudio.play().catch(() => {});
      this.htmlAudio.addEventListener('loadedmetadata', () => {
        if (this.htmlAudio && Number.isFinite(this.htmlAudio.duration)) {
          this.duration = this.htmlAudio.duration;
        }
      });
    } else {
      this.duration = 32;
      this.step = 0;
      this.nextNoteTime = ctx.currentTime + 0.05;
      this.startedAt = ctx.currentTime;
      this.timerId = setInterval(() => this.schedule(), 25);
    }

    return true;
  }

  public pause(): void {
    if (!this.currentBeat) return;
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
  }

  public resume(): void {
    if (!this.currentBeat) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isPlaying = true;
    if (this.htmlAudio) {
      void this.htmlAudio.play().catch(() => {});
    } else {
      this.nextNoteTime = ctx.currentTime + 0.05;
      this.startedAt = ctx.currentTime - this.elapsed;
      this.timerId = setInterval(() => this.schedule(), 25);
    }
  }

  public seek(ratio: number): void {
    if (!this.currentBeat) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const t = clamped * this.duration;
    this.elapsed = t;
    if (this.htmlAudio && Number.isFinite(this.htmlAudio.duration)) {
      this.htmlAudio.currentTime = t;
    } else if (this.ctx) {
      this.startedAt = this.ctx.currentTime - t;
      this.step = Math.floor(clamped * 64) % 16;
    }
  }

  public stopInternal(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio = null;
    }
    if (this.htmlSource) {
      try {
        this.htmlSource.disconnect();
      } catch {
        // Ignore already disconnected source
      }
      this.htmlSource = null;
    }
    this.isPlaying = false;
  }

  public getProgress(): PlaybackProgress {
    if (!this.currentBeat) return { cur: 0, dur: 32, ratio: 0 };
    if (this.htmlAudio) {
      const dur = Number.isFinite(this.htmlAudio.duration)
        ? this.htmlAudio.duration
        : 32;
      const cur = this.htmlAudio.currentTime || 0;
      return { cur, dur, ratio: dur > 0 ? cur / dur : 0 };
    }
    if (this.isPlaying && this.ctx) {
      this.elapsed = (this.ctx.currentTime - this.startedAt) % this.duration;
    }
    return {
      cur: this.elapsed,
      dur: this.duration,
      ratio: this.duration > 0 ? this.elapsed / this.duration : 0,
    };
  }

  public getAudioLevels(): AudioLevels {
    if (!this.analyser) return { bass: 0, mid: 0, high: 0 };
    this.analyser.getByteFrequencyData(this.freqData);
    let bass = 0;
    let mid = 0;
    let high = 0;
    for (let i = 0; i < 8; i++) bass += this.freqData[i];
    for (let i = 8; i < 26; i++) mid += this.freqData[i];
    for (let i = 26; i < 56; i++) high += this.freqData[i];
    return {
      bass: bass / (8 * 255),
      mid: mid / (18 * 255),
      high: high / (30 * 255),
    };
  }

  private midiToFreq(m: number): number {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  private schedule(): void {
    if (!this.isPlaying || !this.currentBeat || !this.ctx) return;
    const secPer16th = 60 / this.currentBeat.bpm / 4;
    while (this.nextNoteTime < this.ctx.currentTime + 0.1) {
      this.triggerStep(this.step, this.nextNoteTime, this.currentBeat.synth);
      this.nextNoteTime += secPer16th;
      this.step = (this.step + 1) % 32;
    }
  }

  private triggerStep(step: number, t: number, cfg: SynthConfig): void {
    const s16 = step % 16;
    const style = cfg.style;

    const kickMap: Record<SynthConfig['style'], number[]> = {
      trap: [0, 6, 10],
      drill: [0, 3, 10, 14],
      rnb: [0, 10],
      synthwave: [0, 4, 8, 12],
      boombap: [0, 7, 10],
      afro: [0, 3, 6, 10, 12],
    };
    const snareMap: Record<SynthConfig['style'], number[]> = {
      trap: [8],
      drill: [6, 12],
      rnb: [4, 12],
      synthwave: [4, 12],
      boombap: [4, 12],
      afro: [4, 11],
    };

    if (kickMap[style].includes(s16)) {
      const bassNote =
        cfg.root - 12 + (step >= 16 ? (cfg.scale[2] ?? 3) : 0);
      this.playKick808(
        t,
        this.midiToFreq(bassNote),
        style === 'drill' && s16 === 14,
      );
    }
    if (snareMap[style].includes(s16)) {
      this.playSnare(t, style === 'boombap');
    }

    if (style === 'trap' || style === 'drill') {
      if (s16 % 2 === 0 || s16 === 11 || s16 === 15) {
        this.playHat(t, s16 === 15 ? 0.14 : 0.08);
      }
    } else if (s16 % 2 === 0) {
      this.playHat(t, 0.06);
    }

    if (style === 'rnb' && (s16 === 0 || s16 === 8)) {
      const base = cfg.root + (step >= 16 ? 5 : 0);
      [0, 3, 7, 10].forEach((iv) =>
        this.playPad(t, this.midiToFreq(base + iv), 1.4, 0.055),
      );
    } else if (style === 'synthwave' && s16 % 2 === 0) {
      const deg = cfg.scale[(step / 2) % cfg.scale.length];
      this.playPluck(
        t,
        this.midiToFreq(cfg.root + 12 + deg),
        0.22,
        'sawtooth',
        0.08,
      );
    } else if (
      s16 === 0 ||
      s16 === 3 ||
      s16 === 6 ||
      s16 === 10 ||
      s16 === 12
    ) {
      const deg = cfg.scale[(step * 3) % cfg.scale.length];
      const oct = s16 === 12 ? 24 : 12;
      this.playPluck(
        t,
        this.midiToFreq(cfg.root + oct + deg),
        0.38,
        style === 'boombap' ? 'triangle' : 'sine',
        0.11,
      );
    }
  }

  private playKick808(t: number, endFreq: number, glide: boolean): void {
    if (!this.ctx || !this.filter) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(34, endFreq), t + 0.075);
    if (glide) {
      osc.frequency.exponentialRampToValueAtTime(endFreq * 1.5, t + 0.24);
    }
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(g);
    g.connect(this.filter);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  private playSnare(t: number, dusty: boolean): void {
    if (!this.ctx || !this.filter) return;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.18);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = dusty ? 1400 : 2200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    noise.connect(f);
    f.connect(g);
    g.connect(this.filter);
    noise.start(t);

    const tone = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    tone.frequency.setValueAtTime(195, t);
    tone.frequency.exponentialRampToValueAtTime(95, t + 0.08);
    tg.gain.setValueAtTime(0.2, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    tone.connect(tg);
    tg.connect(this.filter);
    tone.start(t);
    tone.stop(t + 0.11);
  }

  private playHat(t: number, vol: number): void {
    if (!this.ctx || !this.filter) return;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.05);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    noise.connect(hp);
    hp.connect(g);
    g.connect(this.filter);
    noise.start(t);
  }

  private playPluck(
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    if (!this.ctx || !this.filter) return;
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(380, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(f);
    f.connect(g);
    g.connect(this.filter);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playPad(t: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.filter) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(this.filter);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

export const audioEngine = new BeatAudioEngine();
