// 절차적 사운드: 바람, 강물, 분수, 새, 가끔 우는 귀뚜라미, 잠들기 좋은 포근한 자장가(LP 질감), 교회 종, 발소리
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.t = 0; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C();
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, freq, q) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random();
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(this.master); s.start();
      return { g, f };
    };
    this.wind = loop('lowpass', 380, 0.5);
    this.water = loop('bandpass', 1100, 0.6);
    this.fount = loop('highpass', 2500, 0.3);
    // 귀뚜라미 (가끔, 짧게)
    const co = c.createOscillator(); co.frequency.value = 4400;
    const am = c.createGain(); am.gain.value = 0.5;
    const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 24;
    const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg).connect(am.gain);
    const am2 = c.createGain(); am2.gain.value = 0.5;
    const lfo2 = c.createOscillator(); lfo2.type = 'square'; lfo2.frequency.value = 1.6;
    const lg2 = c.createGain(); lg2.gain.value = 0.5; lfo2.connect(lg2).connect(am2.gain);
    this.cricket = c.createGain(); this.cricket.gain.value = 0;
    co.connect(am).connect(am2).connect(this.cricket).connect(this.master);
    co.start(); lfo.start(); lfo2.start();
    this.nextCricket = 12 + Math.random() * 15;

    // ---- 음악: LP로 듣는 듯한 앰비언트 ----
    // 버스 → 따뜻한 로우패스/하이패스(레코드 음역) → 잔향 → 마스터
    this.music = c.createGain(); this.music.gain.value = 0;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900; lp.Q.value = 0.3;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
    const mid = c.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 420; mid.gain.value = 3; mid.Q.value = 0.6;
    const rv = c.createConvolver();
    const il = c.sampleRate * 3.5, ib = c.createBuffer(2, il, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ib.getChannelData(ch); for (let i = 0; i < il; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / il, 2.6); }
    rv.buffer = ib;
    const wet = c.createGain(); wet.gain.value = 0.55; const dry = c.createGain(); dry.gain.value = 0.7;
    this.musicIn = c.createGain();
    this.musicIn.connect(lp).connect(mid).connect(hp);
    hp.connect(dry).connect(this.music); hp.connect(rv).connect(wet).connect(this.music);
    this.music.connect(this.master);
    // 턴테이블의 미세한 음정 흔들림 (wow & flutter)
    this.wow = c.createGain(); this.wow.gain.value = 1;
    const w1 = c.createOscillator(); w1.frequency.value = 0.55; const wg1 = c.createGain(); wg1.gain.value = 4; w1.connect(wg1).connect(this.wow);
    const w2 = c.createOscillator(); w2.frequency.value = 5.3; const wg2 = c.createGain(); wg2.gain.value = 0.8; w2.connect(wg2).connect(this.wow);
    w1.start(); w2.start();
    // 바늘 지직임 + 옅은 히스
    const cl = c.sampleRate * 6, cb = c.createBuffer(1, cl, c.sampleRate), cd = cb.getChannelData(0);
    for (let i = 0; i < cl; i++) cd[i] = (Math.random() * 2 - 1) * 0.012;
    for (let k = 0; k < 70; k++) { const at = (Math.random() * (cl - 200)) | 0, a = 0.08 + Math.random() * 0.2, n = 6 + (Math.random() * 40) | 0; for (let i = 0; i < n; i++) cd[at + i] += (Math.random() * 2 - 1) * a * (1 - i / n); }
    const cs = c.createBufferSource(); cs.buffer = cb; cs.loop = true;
    const cf = c.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 2200; cf.Q.value = 0.5;
    this.crackle = c.createGain(); this.crackle.gain.value = 0;
    cs.connect(cf).connect(this.crackle).connect(this.master); cs.start();
    this.nextBar = c.currentTime + 1.5; this.bar = 0; this.motif = {}; this.mel = 4;
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.1); }
  note(freq, t, dur, vol, dest, type = 'sawtooth', cutoff = 1800) {
    const c = this.ctx;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.025); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    f.connect(g).connect(dest);
    for (const det of (type === 'sawtooth' ? [-7, 7] : [0])) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  // 길게 번지는 패드 음
  _pad(midi, t, dur, vol) {
    const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.linearRampToValueAtTime(vol * 0.8, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur * 1.45);
    g.connect(this.musicIn);
    for (const [type, det, v] of [['sine', -4, 1], ['triangle', 5, 0.45]]) {
      const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; og.gain.value = v;
      this.wow.connect(o.detune); o.connect(og).connect(g); o.start(t); o.stop(t + dur * 1.5);
    }
  }
  // 부드러운 전자피아노 한 음
  _key(midi, t, vol, len = 4.5, atk = 0.02) {
    const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(vol * 0.3, t + atk + len * 0.2); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    g.connect(this.musicIn);
    for (const [mul, v] of [[1, 1], [2, 0.18], [3, 0.05]]) {
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.value = f * mul; og.gain.value = v;
      this.wow.connect(o.detune); o.connect(og).connect(g); o.start(t); o.stop(t + len + 0.1);
    }
  }
  // 자장가: 느린 3박자, 바장조 5음 음계의 단순한 가락이 되풀이된다 (A A B A). 놀랄 만한 소리는 없다.
  _music() {
    const c = this.ctx, BEAT = 1.08, BAR = BEAT * 3;
    const F = { bass: 41, arp: [53, 60, 57], pad: [53, 57, 60, 67] }, Dm = { bass: 38, arp: [50, 57, 53], pad: [50, 53, 57, 60] },
      Bb = { bass: 46, arp: [53, 58, 62], pad: [53, 58, 62, 65] }, Cs = { bass: 48, arp: [55, 60, 65], pad: [48, 55, 60, 65] },
      C = { bass: 48, arp: [52, 55, 60], pad: [48, 52, 55, 62] }, FA = { bass: 45, arp: [53, 60, 57], pad: [53, 57, 60, 65] }, Gm = { bass: 43, arp: [50, 58, 53], pad: [50, 53, 58, 62] };
    const SEC = { A: [F, Dm, Bb, Cs], B: [Bb, FA, Gm, C] }, FORM = ['A', 'A', 'B', 'A'];
    const PENTA = [60, 62, 65, 67, 69, 72, 74, 77, 79, 81];             // 도 레 파 솔 라 (바장조 5음)
    if (this.nextBar < c.currentTime - 1) this.nextBar = c.currentTime + 0.3;   // 탭이 쉬다 돌아왔을 때 몰아서 울리지 않게
    while (this.nextBar < c.currentTime + 0.6) {
      const t = this.nextBar, bar = this.bar, inSec = bar % 8, secNo = (bar / 8) | 0, name = FORM[secNo % 4], ch = SEC[name][inSec >> 1];
      const breath = 0.85 + 0.15 * Math.sin(bar * 0.4);                   // 숨 쉬듯 천천히 커졌다 작아진다
      // 패드: 화음이 바뀔 때마다 길게 번진다
      if (inSec % 2 === 0) ch.pad.forEach((m, i) => this._pad(m, t + i * 0.3, BAR * 2 * 0.8, (i === 0 ? 0.06 : 0.034) * breath));
      // 왼손: 쿵 · 짝 · 짝 대신 아주 여린 분산화음
      this._key(ch.bass, t, 0.05 * breath, 6, 0.06);
      if (Math.random() < 0.85) this._key(ch.arp[1 - (bar & 1)], t + BEAT + (Math.random() - 0.5) * 0.03, 0.022 * breath, 4, 0.05);
      if (Math.random() < 0.8) this._key(ch.arp[2], t + BEAT * 2 + (Math.random() - 0.5) * 0.03, 0.02 * breath, 4, 0.05);
      // 가락: 섹션마다 8마디 동기를 만들어 두고 되풀이한다. 한 바퀴(AABA)를 돌 때마다 조금 새로 짓는다.
      const key = name + ((secNo / 4) | 0);
      if (!this.motif[key]) {
        const m = []; let i = this.mel;
        const near = tones => { let best = i, bd = 99; PENTA.forEach((p, k) => { if (k < 2 || k > 8) return; if (tones.some(x => (x - p) % 12 === 0)) { const d = Math.abs(k - i) + Math.random() * 0.8; if (d < bd) { bd = d; best = k; } } }); return best; };
        for (let b = 0; b < 8; b++) {
          const cd = SEC[name][b >> 1], r = Math.random(), notes = [];
          if (b === 7) { i = near([65, 69]); notes.push([0, i, 3]); }                       // 끝은 으뜸음 쪽으로 길게
          else if (b === 3 && r < 0.5) { /* 숨 고르기 */ }
          else {
            i = near(cd.pad);
            if (r < 0.4) notes.push([0, i, 3]);
            else if (r < 0.8) { notes.push([0, i, 2]); i = Math.max(2, Math.min(8, i + (Math.random() < 0.5 ? -1 : 1))); notes.push([2, i, 1]); }
            else { notes.push([0, i, 1]); i = Math.max(2, Math.min(8, i + (Math.random() < 0.5 ? -1 : 1))); notes.push([1, i, 2]); }
          }
          m.push(notes);
        }
        this.mel = i; this.motif = { [key]: m, ...(name === 'A' ? {} : { ['A' + ((secNo / 4) | 0)]: this.motif['A' + ((secNo / 4) | 0)] }) };
      }
      for (const [beat, k, len] of this.motif[key][inSec])
        this._key(PENTA[k], t + beat * BEAT + (Math.random() - 0.5) * 0.025, (0.046 + Math.random() * 0.008) * breath, 2.2 + len * 1.3, 0.045);
      this.nextBar += BAR; this.bar++;
    }
  }
  chirp() {
    const c = this.ctx, t = c.currentTime + Math.random() * 0.2;
    const n = 2 + (Math.random() * 4) | 0, base = 2600 + Math.random() * 1600;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), s = t + i * (0.09 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), s + 0.05); o.frequency.exponentialRampToValueAtTime(base * 0.9, s + 0.08);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.011, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, s + 0.09);
      o.connect(g).connect(this.master); o.start(s); o.stop(s + 0.1);
    }
  }
  bell() {
    if (!this.ctx) return; const c = this.ctx;
    for (let k = 0; k < 3; k++) {
      const t = c.currentTime + k * 1.6;
      for (const [r, v] of [[0.5, 0.12], [1, 0.16], [1.19, 0.08], [1.5, 0.07], [2, 0.06], [2.74, 0.04], [4.07, 0.02]]) {
        const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 294 * r;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 4.5 / Math.sqrt(r));
        o.connect(g).connect(this.master); o.start(t); o.stop(t + 5);
      }
    }
  }
  step(surface) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = surface === 'stone' ? 1700 : surface === 'wood' ? 700 : 500; f.Q.value = surface === 'stone' ? 1.5 : 0.8;
    const g = c.createGain(); g.gain.setValueAtTime(surface === 'grass' ? 0.072 : 0.108, t); g.gain.exponentialRampToValueAtTime(0.001, t + (surface === 'wood' ? 0.12 : 0.07));
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + 0.15);
  }
  thud() { if (!this.ctx) return; this.note(70, this.ctx.currentTime, 0.18, 0.25, this.master, 'sine', 400); }
  pluck() { if (!this.ctx) return; const t = this.ctx.currentTime; this.note(880, t, 0.25, 0.06, this.master, 'triangle', 3000); this.note(1320, t + 0.08, 0.3, 0.05, this.master, 'triangle', 3000); }
  update(dt, s) {
    if (!this.ctx) return;
    this.t += dt;
    const ct = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, ct, 0.4);
    set(this.wind.g.gain, 0.025 + 0.0175 * Math.sin(this.t * 0.23) + (s.open ? 0.02 : 0));
    this.wind.f.frequency.setTargetAtTime(320 + 160 * Math.sin(this.t * 0.17), ct, 0.5);
    set(this.water.g.gain, 0.09 * Math.max(0, 1 - s.riverDist / 28));
    set(this.fount.g.gain, 0.035 * Math.max(0, 1 - s.fountDist / 14));
    // 귀뚜라미: 밤에 15~35초에 한 번, 2~3초만
    if (s.night > 0.5 && this.t > this.nextCricket) {
      const g = this.cricket.gain, d = 1.8 + Math.random() * 1.6, v = 0.003 + Math.random() * 0.002;
      g.cancelScheduledValues(ct); g.setValueAtTime(0, ct); g.linearRampToValueAtTime(v, ct + 0.4); g.setValueAtTime(v, ct + d); g.linearRampToValueAtTime(0, ct + d + 0.8);
      this.nextCricket = this.t + 15 + Math.random() * 20;
    }
    // 음악: 어디서나 조용히, 밤에는 조금 더 또렷하게
    set(this.music.gain, 0.8);
    set(this.crackle.gain, 0.022);
    this._music();
    if (s.day > 0.4 && Math.random() < dt * 0.12) this.chirp();
  }
}
