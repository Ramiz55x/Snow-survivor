// ===== محرك الصوت (Web Audio) - كل الأصوات مولّدة برمجياً =====
type OscType = OscillatorType;

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxG!: GainNode;
  musicG!: GainNode;
  noiseBuf!: AudioBuffer;
  vol = { master: 0.8, sfx: 0.9, music: 0.5 };
  musicTimer: number | null = null;
  musicMode: 'menu' | 'game' | null = null;
  step = 0;
  nextT = 0;
  eng: { o1: OscillatorNode; o2: OscillatorNode; g: GainNode; n: AudioBufferSourceNode; ng: GainNode; f: BiquadFilterNode } | null = null;

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.sfxG = this.ctx.createGain();
      this.musicG = this.ctx.createGain();
      this.sfxG.connect(this.master);
      this.musicG.connect(this.master);
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVol();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setVolumes(master: number, sfx: number, music: number) {
    this.vol = { master, sfx, music };
    this.applyVol();
  }

  private applyVol() {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.sfxG.gain.value = this.vol.sfx;
    this.musicG.gain.value = this.vol.music * 0.6;
  }

  tone(freq: number, dur: number, type: OscType = 'sine', vol = 0.3, slide = 0, delay = 0, dest?: AudioNode) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest ?? this.sfxG);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise(dur: number, vol = 0.3, ftype: BiquadFilterType = 'lowpass', f0 = 1000, f1 = 300, delay = 0, q = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = ftype;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.sfxG);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  play(name: string, v = 1) {
    if (!this.ctx) return;
    switch (name) {
      case 'click': this.tone(880, 0.07, 'square', 0.1); this.tone(1320, 0.06, 'square', 0.06, 0, 0.04); break;
      case 'back': this.tone(520, 0.08, 'square', 0.1, -200); break;
      case 'buy': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.22, 0, i * 0.07)); break;
      case 'deny': this.tone(180, 0.18, 'sawtooth', 0.15, -60); this.tone(150, 0.2, 'sawtooth', 0.12, -40, 0.1); break;
      case 'count': this.tone(660, 0.14, 'square', 0.14); break;
      case 'go': this.tone(990, 0.35, 'square', 0.16); this.tone(1320, 0.4, 'triangle', 0.16, 0, 0.05); break;
      case 'fire':
        this.noise(0.28, 0.22 * v, 'bandpass', 400, 2200, 0, 1.2);
        this.tone(300 + 100 * (1 - v), 0.18, 'sine', 0.2, -160);
        break;
      case 'hit':
        this.tone(140, 0.25, 'sine', 0.5, -90);
        this.noise(0.2, 0.35, 'highpass', 3000, 6000);
        [1760, 2349, 2794].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.1, 0, 0.03 + i * 0.03));
        break;
      case 'burst':
        this.noise(0.45, 0.4, 'lowpass', 4500, 400, 0, 0.8);
        this.tone(220, 0.3, 'triangle', 0.25, -150);
        this.noise(0.15, 0.2, 'highpass', 5000, 7000, 0.05);
        break;
      case 'splat': this.noise(0.18, 0.18, 'lowpass', 2500, 500); break;
      case 'crack': this.noise(0.08, 0.2, 'bandpass', 2500, 1200, 0, 4); this.noise(0.06, 0.15, 'bandpass', 3500, 1800, 0.07, 4); break;
      case 'tilefall': this.noise(0.5, 0.18, 'lowpass', 600, 120); this.tone(90, 0.4, 'sine', 0.2, -50); break;
      case 'splash': this.noise(0.5, 0.25 * v, 'lowpass', 3000, 300, 0, 0.6); break;
      case 'fall': this.tone(900, 0.9, 'sine', 0.2, -750); break;
      case 'freeze': [2093, 2637, 3136].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.08, 0, i * 0.04)); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.28, 'square', 0.14, 0, i * 0.13)); break;
      case 'lose': [440, 392, 330, 262].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.22, 0, i * 0.2)); break;
      case 'coin': this.tone(1568, 0.08, 'square', 0.12); this.tone(2093, 0.18, 'square', 0.12, 0, 0.07); break;
    }
  }

  // صوت المحرك والانزلاق
  engineStart() {
    if (!this.ctx || this.eng) return;
    const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'square';
    o1.frequency.value = 48; o2.frequency.value = 72;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 260;
    const g = c.createGain(); g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfxG);
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1800; nf.Q.value = 0.7;
    const ng = c.createGain(); ng.gain.value = 0;
    n.connect(nf); nf.connect(ng); ng.connect(this.sfxG);
    o1.start(); o2.start(); n.start();
    this.eng = { o1, o2, g, n, ng, f };
  }

  engineSet(speed01: number, charging: boolean) {
    if (!this.ctx || !this.eng) return;
    const t = this.ctx.currentTime;
    const { o1, o2, g, ng, f } = this.eng;
    o1.frequency.setTargetAtTime(46 + speed01 * 38, t, 0.1);
    o2.frequency.setTargetAtTime(69 + speed01 * 55, t, 0.1);
    f.frequency.setTargetAtTime(220 + speed01 * 380, t, 0.1);
    g.gain.setTargetAtTime(0.05 + speed01 * 0.1, t, 0.1);
    ng.gain.setTargetAtTime(charging ? 0.02 + speed01 * 0.06 : 0, t, 0.12);
  }

  engineStop() {
    if (!this.eng) return;
    const e = this.eng;
    this.eng = null;
    try { e.o1.stop(); e.o2.stop(); e.n.stop(); } catch { /* */ }
  }

  // ===== الموسيقى =====
  startMusic(mode: 'menu' | 'game') {
    if (!this.ctx) return;
    if (this.musicMode === mode && this.musicTimer) return;
    this.stopMusic();
    this.musicMode = mode;
    this.step = 0;
    this.nextT = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 120);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicMode = null;
  }

  private schedule() {
    if (!this.ctx || !this.musicMode) return;
    const game = this.musicMode === 'game';
    const stepDur = game ? 0.17 : 0.26;
    const scale = game ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14];
    const root = game ? 196 : 261.63;
    const mel = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 3];
    const bass = [0, 0, 3, 3, 5, 5, 4, 4];
    while (this.nextT < this.ctx.currentTime + 0.4) {
      const s = this.step;
      const delay = this.nextT - this.ctx.currentTime;
      const f = (n: number, oct = 1) => root * Math.pow(2, scale[((n % 7) + 7) % 7] / 12) * oct * (n >= 7 ? 2 : 1);
      // لحن (أجراس)
      const m = mel[s % 16];
      if (s % 2 === 0 || !game) this.tone(f(m, 2), stepDur * 3, 'triangle', 0.11, 0, delay, this.musicG);
      if (!game && s % 4 === 0) this.tone(f(m, 4), stepDur * 2, 'sine', 0.05, 0, delay + 0.02, this.musicG);
      // باص
      if (s % 2 === 0) this.tone(f(bass[(s >> 1) % 8], 0.5), stepDur * 2, game ? 'sawtooth' : 'sine', game ? 0.09 : 0.14, 0, delay, this.musicG);
      // إيقاع
      if (game) {
        if (s % 4 === 0) this.tone(110, 0.12, 'sine', 0.3, -70, delay, this.musicG);
        if (s % 4 === 2) this.noiseAt(0.05, 0.06, delay);
        if (s % 2 === 1) this.noiseAt(0.02, 0.03, delay);
      }
      this.step++;
      this.nextT += stepDur;
    }
  }

  private noiseAt(dur: number, vol: number, delay: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 6000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.musicG);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }
}

export const audio = new AudioEngine();

export function vibrate(ms: number | number[], enabled: boolean) {
  if (!enabled) return;
  try { navigator.vibrate?.(ms); } catch { /* */ }
}
