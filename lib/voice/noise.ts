/**
 * Bazaar noise simulator — generated entirely with WebAudio (no audio files):
 * brown noise (traffic rumble) + band-passed noise bursts (crowd chatter) + random two-tone horns.
 * Played OUT LOUD so a real microphone test is genuinely noisy. Ducks while GallaVani speaks.
 */

export type NoiseLevel = 0 | 1 | 2 | 3;
const GAIN: Record<NoiseLevel, number> = { 0: 0, 1: 0.12, 2: 0.25, 3: 0.42 };

export class BazaarNoise {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timers: number[] = [];
  private level: NoiseLevel = 0;

  get running() {
    return this.level > 0;
  }

  start(level: NoiseLevel) {
    if (level === 0) return this.stop();
    this.level = level;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.buildBed();
      this.scheduleHorn();
      this.scheduleChatter();
    }
    this.master!.gain.setTargetAtTime(GAIN[level], this.ctx.currentTime, 0.3);
  }

  duck(on: boolean) {
    if (!this.ctx || !this.master || !this.level) return;
    this.master.gain.setTargetAtTime(on ? GAIN[this.level] * 0.25 : GAIN[this.level], this.ctx.currentTime, 0.15);
  }

  stop() {
    this.level = 0;
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.master = null;
  }

  private noiseBuffer(seconds: number, brown: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  private buildBed() {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(4, true);
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0.9;
    src.connect(g).connect(this.master!);
    src.start();
    // faint fan hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer(2, false);
    hiss.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3000;
    const hg = ctx.createGain();
    hg.gain.value = 0.05;
    hiss.connect(hp).connect(hg).connect(this.master!);
    hiss.start();
  }

  private scheduleHorn() {
    const fire = () => {
      if (!this.ctx || !this.master) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const dur = 0.25 + Math.random() * 0.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.02);
      g.gain.setValueAtTime(0.35, t + dur);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
      const f = 380 + Math.random() * 180;
      for (const mult of [1, 1.26]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f * mult;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2200;
        o.connect(lp).connect(g);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
      g.connect(this.master);
      this.timers.push(window.setTimeout(fire, 4000 + Math.random() * 5000));
    };
    this.timers.push(window.setTimeout(fire, 1500));
  }

  private scheduleChatter() {
    const fire = () => {
      if (!this.ctx || !this.master) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(1.5, false);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 500 + Math.random() * 900;
      bp.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.15);
      g.gain.linearRampToValueAtTime(0, t + 1.4);
      // syllable-like amplitude modulation
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 4 + Math.random() * 3;
      const lg = ctx.createGain();
      lg.gain.value = 0.12;
      lfo.connect(lg).connect(g.gain);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t);
      lfo.start(t);
      lfo.stop(t + 1.5);
      this.timers.push(window.setTimeout(fire, 700 + Math.random() * 1600));
    };
    fire();
  }
}
