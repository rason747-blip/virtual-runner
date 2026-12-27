// 친구의 발소리, 숨소리, 말. gap 은 +면 친구가 앞(m)
class FriendSound {
  constructor() { this.gap = 3; this.side = 1; this.ear = 'both'; this.voice = 'f'; this.on = false; this.cad = 172; this.effort = 0; this.foot = 0; this.nextStep = 0; this.bags = {}; this.talking = null; this.ready = false; }
  async open() { // 버튼을 누른 순간에 불러야 아이폰에서 소리가 난다
    if (this.ac) { this.ac.resume(); return this.loading; }
    const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const G = () => ac.createGain(), P = () => { const p = ac.createPanner(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; return p; };
    this.out = ac.createDynamicsCompressor(); this.out.threshold.value = -10; this.out.connect(ac.destination);
    this.duck = G(); this.bus = G(); this.bus.gain.value = 0; this.duck.connect(this.bus); this.bus.connect(this.out);
    this.low = ac.createBiquadFilter(); this.low.type = 'lowpass'; this.pan = P(); this.lean = ac.createStereoPanner(); this.lean.connect(this.duck);
    this.tone = ac.createBiquadFilter(); this.tone.type = 'highshelf'; this.tone.frequency.value = 3500; this.breath = G(); this.breath.gain.value = 0; this.breath.connect(this.tone); this.talk = G(); this.talk.connect(this.tone);
    this.headPan = P(); this.headLean = ac.createStereoPanner(); this.headLean.connect(this.out); this.route();
    this.loading = Promise.all(['sounds.json', 'sfx.mp3', 'f.mp3', 'm.mp3'].map(async (n, i) => { const r = await fetch(n); if (!r.ok) throw Error(n); return i ? new Promise((ok, no) => r.arrayBuffer().then(b => { ac.decodeAudioData(b, ok, no)?.catch(() => {}); }, no)) : r.json(); }))
      .then(([j, sfx, f, m]) => { this.map = j; this.buf = { sfx, f, m }; this.ready = true; });
    this.timer = setInterval(() => this.tick(), 40); return this.loading;
  }
  route() {
    if (!this.ac) return; for (const n of [this.low, this.pan, this.tone, this.headPan]) n.disconnect();
    if (this.ear === 'one') { this.low.connect(this.duck); this.tone.connect(this.out); } else { this.low.connect(this.pan); this.pan.connect(this.lean); this.tone.connect(this.headPan); this.headPan.connect(this.headLean); }
  }
  run(on) { this.on = on; if (this.ac) { this.nextStep = this.ac.currentTime + .1; this.bus.gain.setTargetAtTime(on ? 1 : 0, this.ac.currentTime, .15); if (!on) this.hush(); } }
  place() {
    const a = Math.abs(this.gap), t = this.ac.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .1), x = this.side * 1.1, z = -this.gap;
    for (const [p, y] of [[this.pan, -1.5], [this.headPan, 0]]) if (p.positionX) { set(p.positionX, x); set(p.positionY, y); set(p.positionZ, z); } else p.setPosition(x, y, z);
    set(this.lean.pan, this.side * .55 / (1 + a / 4)); set(this.headLean.pan, this.side * .3 / (1 + a / 6)); set(this.tone.gain, z > .8 ? -7 : 0);
    set(this.low.frequency, Math.max(1100, 12000 / (1 + a / 5))); set(this.breath.gain, this.gap < 1.5 ? 2.1 / (1 + Math.max(0, a - .5) / 3.5) : 0); set(this.talk.gain, 1.15 / (1 + a / 28));
  }
  clip(buf, [at, len], t, gain, rate, dest) { const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(dest); s.start(t, at, len); return s; }
  one(a) { return a[Math.floor(Math.random() * a.length)]; }
  tick() {
    this.place(); if (!this.on || !this.ready) return; const ac = this.ac, now = ac.currentTime; if (this.nextStep < now - .3) this.nextStep = now + .05;
    while (this.nextStep < now + .16) {
      const t = this.nextStep, l = (.85 + Math.random() * .3) / Math.pow(1 + Math.abs(this.gap) / 5, 1.15), left = this.foot % 2, c = this.foot % 4, iv = 60 / this.cad, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(left ? 118 : 106, t); o.frequency.exponentialRampToValueAtTime(46, t + .08); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.5 * l, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .1); o.connect(g); g.connect(this.low); o.start(t); o.stop(t + .12);
      let s; do s = this.one(this.map.step); while (s === this.prev); this.prev = s; this.clip(this.buf.sfx, s, t, 1.5 * l, (left ? 1.05 : .98) * (.95 + Math.random() * .1), this.low);
      if (!this.talking && (c === 0 || c === 2)) { const k = c ? 'out' : 'in'; this.clip(this.buf.sfx, this.one(this.map.breath[this.voice][k]), t, (c ? .5 : .3) * (1 + this.effort) * (.85 + Math.random() * .3), (this.voice === 'm' && !c ? .84 : 1) * (.96 + Math.random() * .1), this.breath); }
      this.foot++; this.nextStep += iv * (1 + (Math.random() - .5) * .03);
    }
  }
  say(k) { // 읽은 문장을 돌려준다
    if (!this.ready) return ''; const L = this.map.lines[k]; if (!this.bags[k]?.length) this.bags[k] = L.map((x, i) => i).filter(i => this.goal === 330 || !L[i].includes('오분 삼십초')).sort(() => Math.random() - .5);
    this.hush(); const i = this.bags[k].pop(), t = this.ac.currentTime; this.duck.gain.setTargetAtTime(.6, t, .12);
    const s = this.talking = this.clip(this.buf[this.voice], this.map[this.voice][k][i], t + .05, 1, 1, this.talk);
    s.onended = () => { if (this.talking === s) { this.talking = null; this.duck.gain.setTargetAtTime(1, this.ac.currentTime, .3); } }; return L[i];
  }
  hush() { if (this.talking) { try { this.talking.stop(); } catch {} this.talking = null; } this.duck?.gain.setTargetAtTime(1, this.ac.currentTime, .1); }
}
