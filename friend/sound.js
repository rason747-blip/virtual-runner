// 친구의 발소리, 숨소리, 말. gap 은 +면 친구가 앞(m)
const VER = '8', NEW = { 'sfx.mp3': '9', 'sounds.json': '9' }; // 파일을 바꾸면 올린다
const c4 = n => n % 4 ? 1.05 : 1.6; // 박자를 잡아 줄 때는 네 걸음마다 또렷하게
class FriendSound {
  constructor() { this.gap = 3; this.heard = null; this.side = 1; this.ear = 'both'; this.voice = 'f'; this.on = false; this.cad = 180; this.effort = 0; this.foot = 0; this.puff = 0; this.out = 1; this.hard = false; this.nextStep = 0; this.bags = {}; this.talking = null; this.ready = false; this.files = {}; this.buf = {}; this.quiet = false; this.firm = false; }
  // 반대쪽 귀만 줄인다. 두 귀 소리를 섞지 않아야 귀에 닿는 시간 차이(바이노럴)가 산다. v: -1 왼쪽 ~ 1 오른쪽
  ears() {
    const ac = this.ac, s = ac.createChannelSplitter(2), m = ac.createChannelMerger(2), l = ac.createGain(), r = ac.createGain();
    s.connect(l, 0); s.connect(r, 1); l.connect(m, 0, 0); r.connect(m, 0, 1);
    return { in: s, out: m, set: (v, t) => { l.gain.setTargetAtTime(v > 0 ? 1 - v : 1, t, .1); r.gain.setTargetAtTime(v < 0 ? 1 + v : 1, t, .1); } };
  }
  async open() { // 버튼을 누른 순간에 불러야 아이폰에서 소리가 난다
    if (this.ac) { this.ac.resume(); return this.load(); }
    const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const G = () => ac.createGain(), P = () => { const p = ac.createPanner(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; return p; };
    this.out = ac.createDynamicsCompressor(); this.out.threshold.value = -10; this.out.connect(ac.destination);
    this.duck = G(); this.bus = G(); this.bus.gain.value = 0; this.duck.connect(this.bus); this.bus.connect(this.out);
    this.low = ac.createBiquadFilter(); this.low.type = 'lowpass'; this.pan = P(); this.lean = this.ears(); this.lean.out.connect(this.duck);
    this.dull = ac.createBiquadFilter(); this.dull.type = 'highshelf'; this.dull.frequency.value = 3000; this.low.connect(this.dull);
    this.tone = ac.createBiquadFilter(); this.tone.type = 'highshelf'; this.tone.frequency.value = 3500; this.breath = G(); this.breath.gain.value = 0; this.breath.connect(this.tone); this.cloth = G(); this.cloth.gain.value = 0; this.cloth.connect(this.tone); this.talk = G(); this.talk.connect(this.tone);
    this.headPan = P(); this.headLean = this.ears(); this.headLean.out.connect(this.out); this.route();
    this.timer = setInterval(() => this.tick(), 40); return this.load();
  }
  // 처음 한 번만 받는다. 목소리는 고른 것만 받고, 실패하면 다음에 다시 받는다
  get(n) { return this.files[n] ||= (async () => { const r = await fetch(n + '?v=' + (NEW[n] || VER)); if (!r.ok) throw Error(n); return n.endsWith('json') ? r.json() : new Promise((ok, no) => r.arrayBuffer().then(b => { this.ac.decodeAudioData(b, ok, no)?.catch(() => {}); }, no)); })().catch(e => { delete this.files[n]; throw e; }); }
  async load() {
    const v = this.voice, [a, b, sfx, one, two] = await Promise.all(['sounds.json', 'lead.json', 'sfx.mp3', v + '.mp3', `lead-${v}.mp3`].map(n => this.get(n)));
    this.map = { ...a, lines: { ...a.lines, ...b.lines }, f: { ...a.f, ...b.f }, m: { ...a.m, ...b.m } }; this.more = b.lines; this.buf.sfx = sfx; this.buf[v] = one; this.buf[v + '2'] = two; this.ready = true;
  }
  route() {
    if (!this.ac) return; for (const n of [this.dull, this.pan, this.tone, this.headPan]) n.disconnect();
    if (this.ear === 'one') { this.dull.connect(this.duck); this.tone.connect(this.out); } else { this.dull.connect(this.pan); this.pan.connect(this.lean.in); this.tone.connect(this.headPan); this.headPan.connect(this.headLean.in); }
  }
  run(on) { this.on = on; if (this.ac) { this.nextStep = this.ac.currentTime + .1; this.bus.gain.setTargetAtTime(on ? this.quiet ? .7 : 1 : 0, this.ac.currentTime, .15); if (!on) this.hush(); } }
  place() {
    const a = Math.abs(this.gap), h = this.heard ?? a, t = this.ac.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .1), z = -this.gap, x = this.side * (1.1 + Math.min(2, a * .2)); // 멀어져도 옆 방향이 남게 조금 벌린다
    const back = Math.max(0, Math.min(1, (z - .2) / 1.5)), front = Math.max(0, Math.min(1, -z / 2)); // 뒤는 귓바퀴에 가려 어둡고 앞은 밝다
    for (const [p, y] of [[this.pan, -.8], [this.headPan, 0]]) if (p.positionX) { set(p.positionX, x); set(p.positionY, y); set(p.positionZ, z); } else p.setPosition(x, y, z);
    this.lean.set(this.side * .6 / (1 + a / 5), t); this.headLean.set(this.side * .5 / (1 + a / 6), t); set(this.tone.gain, 2 * front - 9 * back); set(this.dull.gain, 2 * front - 8 * back);
    set(this.low.frequency, Math.max(1100, 12000 / (1 + h / 5))); set(this.breath.gain, Math.max(0, Math.min(1, (2.5 - this.gap) / 1.2)) * .92 / (1 + Math.max(0, a - .5) / 3.5)); set(this.cloth.gain, Math.exp(-this.gap * this.gap / 2.5)); // 옷 스치는 소리는 바로 옆에서만 은은하게 set(this.talk.gain, (this.quiet ? .8 : 1.15) / (1 + Math.min(a, 40) / 28));
  }
  clip(buf, [at, len], t, gain, rate, dest) { const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(dest); s.start(t, at, len); return s; }
  one(a) { return a[Math.floor(Math.random() * a.length)]; }
  tick() {
    const ac = this.ac, now = ac.currentTime; if (this.on && ac.state !== 'running' && Date.now() - (this.tried || 0) > 2000) { this.tried = Date.now(); ac.resume().catch(() => {}); } // 전화가 끝나면 소리를 되살린다
    this.place(); if (!this.on || !this.ready) return; if (this.nextStep < now - .3) this.nextStep = now + .05;
    while (this.nextStep < now + .16) {
      const t = this.nextStep, still = !this.cad, l = (this.firm ? c4(this.foot) : .85 + Math.random() * .3) / Math.pow(1 + (this.heard ?? Math.abs(this.gap)) / 5, 1.15), left = this.foot % 2, iv = still ? .85 : 60 / this.cad;
      if (!still) { // 멈춰 서 있을 때는 숨소리만 낸다
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(left ? 118 : 106, t); o.frequency.exponentialRampToValueAtTime(46, t + .08); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.5 * l, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .1); o.connect(g); g.connect(this.low); o.start(t); o.stop(t + .12);
      let s; do s = this.one(this.map.step); while (s === this.prev); this.prev = s; this.clip(this.buf.sfx, s, t, 1.5 * l, (left ? 1.05 : .98) * (.95 + Math.random() * .1), this.low);
      }
      if (!still) this.clip(this.buf.sfx, this.one(this.map.cloth), t + iv * .4, .5 * (.7 + Math.random() * .6), .9 + Math.random() * .2, this.cloth);
      this.hard = this.effort > (this.hard ? .4 : .55); // 편할 때는 세 걸음마다, 힘들 때는 두 걸음마다 숨을 쉰다
      const puff = ++this.puff >= (this.hard || still ? 2 : 3); if (puff) { this.puff = 0; this.out ^= 1; }
      if (puff && !this.talking) { const c = this.out, k = c ? 'out' : 'in'; this.clip(this.buf.sfx, this.one(this.map.breath[this.voice][k]), t, (c ? .5 : .3) * (1 + .5 * this.effort) * (.85 + Math.random() * .3), (this.voice === 'm' && !c ? .84 : 1) * (.96 + Math.random() * .1), this.breath); }
      this.foot++; this.nextStep += iv * (1 + (this.firm ? 0 : (Math.random() - .5) * .03));
    }
  }
  say(k, pace, then, pick) { // pick: 고르지 않고 정해진 문장을 읽는다
    // 읽은 문장을 돌려준다. pace(초)나 then([[이름, 번호]…])을 주면 이어서 말한다
    const L = this.map?.lines[k]; if (!this.ready || !L) return ''; if (!this.bags[k]?.length) this.bags[k] = L.map((x, i) => i).filter(i => (this.goal === 330 || !L[i].includes('오분 삼십초')) && !(this.strict && /기다려 줄게|뛸게|늦출게|어디 안 가|여기 있어/.test(L[i]))).sort(() => Math.random() - .5);
    this.hush(); const i = pick ?? this.bags[k].pop(), t = this.ac.currentTime; this.duck.gain.setTargetAtTime(.6, t, .12);
    const list = [[k, i], ...(pace ? [['pace', Math.round((pace - 190) / 10)]] : []), ...(then || [])].filter(([a, b]) => this.map[this.voice][a]?.[b]); let at = t + .05;
    const all = list.map(([a, b]) => { const c = this.map[this.voice][a][b], s = this.clip(this.buf[this.voice + (this.more[a] ? '2' : '')], c, at, 1, 1, this.talk); at += c[1] + .08; return s; }), s = all.at(-1);
    this.before = all.slice(0, -1); this.talking = s;
    s.onended = () => { if (this.talking === s) { this.talking = null; this.duck.gain.setTargetAtTime(1, this.ac.currentTime, .3); } }; return list.map(([a, b]) => this.map.lines[a][b]).join(' ');
  }
  hush() { if (this.talking) { for (const s of [...(this.before || []), this.talking]) try { s?.stop(); } catch {} this.talking = this.before = null; } this.duck?.gain.setTargetAtTime(1, this.ac.currentTime, .1); }
}
