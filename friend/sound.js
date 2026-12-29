// 친구의 발소리, 숨소리, 말. gap 은 +면 친구가 앞(m)
const VER = '8', NEW = { 'sfx.mp3': '17', 'sounds.json': '17', 'ears-1.bin': '15', 'ears-2.bin': '15', 'ears-3.bin': '15', 'ears-4.bin': '15', 'ears-5.bin': '15', 'lead.json': '9', 'lead-f.mp3': '9', 'lead-m.mp3': '9', 'next.json': '9', 'next-f.mp3': '9', 'next-m.mp3': '9' }; // 파일을 바꾸면 올린다
const GUST = 1.2; // 바람의 크기
const c4 = n => n % 4 ? 1.05 : 1.6; // 박자를 잡아 줄 때는 네 걸음마다 또렷하게
// 귀 울림 표(ears-N.bin). 친구가 지나는 길의 자리마다 왼발, 오른발, 머리에서 두 귀까지의 울림이 들어 있다. 아이폰 앱도 같은 표를 쓴다
class Ears {
  constructor(ac, b) {
    const [, P, TF, TH, n] = new Int32Array(b, 0, 6), [step, scale] = new Float32Array(b, 24, 2), v = new Int16Array(b, 32); Object.assign(this, { ac, P, T: [TF, TF, TH], step, scale, v, from: 4 * n, row: 4 * TF + 2 * TH, kept: new Map() });
    const w = this.wet = ac.createBuffer(2, Math.ceil(.16 * ac.sampleRate), ac.sampleRate); for (let e = 0; e < 2; e++) { const d = w.getChannelData(e); for (let i = 0; i < n; i++) d[Math.round(v[2 * (e * n + i)] * ac.sampleRate / 44100)] += v[2 * (e * n + i) + 1] / 32767; }
  }
  at(gap) { return Math.max(0, Math.min(this.P - 1.001, Math.asinh(gap / .6) / this.step + (this.P - 1) / 2)); }
  buffer(kind, i) {
    const key = kind * 1000 + i; if (this.kept.has(key)) return this.kept.get(key); const T = this.T[kind], R = this.ac.sampleRate, q = 44100 / R, N = Math.ceil(T / q), b = this.ac.createBuffer(2, N, R), at = this.from + i * this.row + (kind === 2 ? 4 * this.T[0] : kind * 2 * T);
    for (let e = 0; e < 2; e++) { const h = this.v.subarray(at + e * T, at + (e + 1) * T), d = b.getChannelData(e); if (q === 1) for (let k = 0; k < T; k++) d[k] = h[k] * this.scale;
      else for (let k = 0; k < N; k++) { const x = k * q, c = Math.floor(x), m = Math.min(1, 1 / q); let a = 0; for (let j = c - 15; j <= c + 16; j++) if (j >= 0 && j < T) { const t = x - j, y = Math.PI * t * m; a += h[j] * (Math.abs(y) < 1e-6 ? 1 : Math.sin(y) / y) * (.5 + .5 * Math.cos(Math.PI * t / 16.5)); } d[k] = a * m * this.scale * q; } }
    this.kept.set(key, b); return b;
  }
}
// 소리 하나를 친구의 자리에 놓는다. 이웃한 두 자리의 울림을 섞어 움직임을 매끄럽게 잇는다
class Spot {
  constructor(ac, kind) { this.ac = ac; this.kind = kind; this.in = ac.createGain(); this.out = ac.createGain(); this.on = new Map(); }
  move(ears, gap) {
    const t = this.ac.currentTime, u = ears.at(gap), c = Math.floor(u), want = new Map([[c, 1 - (u - c)], [c + 1, u - c]]); if (this.ears !== ears) { for (const x of this.on.values()) this.drop(x); this.on.clear(); this.ears = ears; }
    const first = !this.on.size; for (const [i, w] of want) { let x = this.on.get(i); if (!x) { x = { g: this.ac.createGain(), c: this.ac.createConvolver() }; x.c.normalize = false; x.c.buffer = ears.buffer(this.kind, i); x.g.gain.value = first ? w : 0; this.in.connect(x.g); x.g.connect(x.c); x.c.connect(this.out); this.on.set(i, x); } x.used = t; x.g.gain.setTargetAtTime(w, t, .04); }
    for (const [i, x] of this.on) if (!want.has(i)) { if (x.used >= 0) { x.g.gain.setTargetAtTime(0, t, .04); x.left = t; x.used = -1; } else if (t - x.left > .5) { this.drop(x); this.on.delete(i); } }
  }
  drop(x) { this.in.disconnect(x.g); x.g.disconnect(); x.c.disconnect(); }
}
class FriendSound {
  constructor() { this.gap = 3; this.heard = null; this.side = 1; this.ear = 'both'; this.voice = 'f'; this.on = false; this.cad = 180; this.effort = 0; this.foot = 0; this.puff = 0; this.exhale = 1; this.hard = false; this.nextStep = 0; this.bags = {}; this.talking = null; this.ready = false; this.files = {}; this.buf = {}; this.quiet = false; this.firm = false; this.fit = '1'; this.warm = this.calm = this.brush = this.hunt = this.win = 0; this.old = false; this.at = this.atV = 3; this.level = 1; this.other = false; this.far = 0; this.sway = 0; this.used = []; }
  // 반대쪽 귀만 줄인다. 두 귀 소리를 섞지 않아야 귀에 닿는 시간 차이(바이노럴)가 산다. v: -1 왼쪽 ~ 1 오른쪽
  sides() {
    const ac = this.ac, s = ac.createChannelSplitter(2), m = ac.createChannelMerger(2), l = ac.createGain(), r = ac.createGain();
    s.connect(l, 0); s.connect(r, 1); l.connect(m, 0, 0); r.connect(m, 0, 1);
    return { in: s, out: m, set: (v, t) => { l.gain.setTargetAtTime(v > 0 ? 1 - v : 1, t, .1); r.gain.setTargetAtTime(v < 0 ? 1 + v : 1, t, .1); } };
  }
  async open() { // 버튼을 누른 순간에 불러야 아이폰에서 소리가 난다
    if (this.ac) { this.ac.resume(); return this.load(); }
    const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const G = () => ac.createGain(), F = (type, hz) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; return f; };
    this.out = ac.createDynamicsCompressor(); this.out.threshold.value = -10; const trim = G(); trim.gain.value = .85; this.out.connect(trim); const soft = ac.createWaveShaper(), half = G(), N = 4097, cv = new Float32Array(N); half.gain.value = .5; for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); } soft.curve = cv; trim.connect(half); half.connect(soft); soft.connect(ac.destination); // 가장 큰 순간에도 찢어지지 않게
    this.duck = G(); this.bus = G(); this.bus.gain.value = 0; this.duck.connect(this.bus); this.bus.connect(this.out);
    this.lean = this.sides(); this.lean.out.connect(this.duck); this.headLean = this.sides(); this.headLean.out.connect(this.out);
    this.feet = [0, 1].map(k => { const f = { low: F('lowpass', 12000), deep: F('lowshelf', 220), dull: F('highshelf', 3000), spot: new Spot(ac, k) }; f.low.connect(f.deep); f.deep.connect(f.dull); f.spot.out.connect(this.lean.in); return f; }); // 왼발, 오른발
    this.tone = F('highshelf', 3500); this.breath = G(); this.breath.gain.value = 0; this.cloth = G(); this.cloth.gain.value = 0;
    this.bob = G(); this.bob.connect(this.tone); this.breath.connect(this.bob); this.cloth.connect(this.bob); this.bobV = G(); // 발이 닿을 때마다 숨, 옷, 말이 함께 살짝 출렁인다. 한 몸에서 나는 소리로 들리게 한다
    // 제치는 순간의 바람. 친구와 같은 자리에서 앞에서 뒤로 스친다
    const nb = ac.createBuffer(1, 2 * ac.sampleRate, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; this.wind = F('bandpass', 400); this.wind.Q.value = .7; this.gust = G(); this.gust.gain.value = 0; ns.connect(this.wind); this.wind.connect(this.gust); this.gust.connect(this.tone); ns.start();
    // 멀리서 외치는 목소리: 낮은 소리는 흩어지고, 힘준 소리가 남고, 메아리가 늦게 따라온다
    this.talk = G(); this.thin = F('highpass', 80); this.edge = F('peaking', 2200); this.edge.Q.value = .8; this.air = F('lowpass', 14000); this.talk.connect(this.bobV); this.bobV.connect(this.thin); this.thin.connect(this.edge); this.edge.connect(this.air); this.toneV = F('highshelf', 3500); this.air.connect(this.toneV);
    this.hey = G(); this.hey.connect(this.bob); // 다음 사람의 말은 그 사람의 자리에서 들린다
    this.head = new Spot(ac, 2); this.head.out.connect(this.headLean.in); this.headV = new Spot(ac, 2); this.leanV = this.sides(); this.leanV.out.connect(this.out); this.headV.out.connect(this.leanV.in); // 친구의 말은 따로 놓는다. 다음 사람이 옆에 있어도 친구는 저 앞에서 외친다
    // 옅은 바깥 울림. 멀어질수록 곧장 오는 소리보다 덜 줄어 거리가 느껴진다
    this.wetFeet = G(); this.wetHead = G(); this.wetFeet.gain.value = this.wetHead.gain.value = 0; const hp = F('highpass', 300), lp = F('lowpass', 4000); this.wet = ac.createConvolver(); this.wet.normalize = false; this.wetFeet.connect(hp); this.wetHead.connect(hp); hp.connect(lp); lp.connect(this.wet); this.wet.connect(this.out);
    this.wetTalk = G(); this.wetTalk.gain.value = 0; this.wetTalk.connect(hp); this.echo = [.17, .31].map(d => { const w = ac.createDelay(.5), g = G(); w.delayTime.value = d; g.gain.value = 0; w.connect(g); g.connect(hp); return { w, g }; });
    this.route();
    this.timer = setInterval(() => this.tick(), 40); return this.load();
  }
  // 처음 한 번만 받는다. 목소리는 고른 것만 받고, 실패하면 다음에 다시 받는다
  get(n) { return this.files[n] ||= (async () => { const r = await fetch(n + '?v=' + (NEW[n] || VER)); if (!r.ok) throw Error(n); return n.endsWith('json') ? r.json() : n.endsWith('bin') ? r.arrayBuffer() : new Promise((ok, no) => r.arrayBuffer().then(b => { this.ac.decodeAudioData(b, ok, no)?.catch(() => {}); }, no)); })().catch(e => { delete this.files[n]; throw e; }); }
  async load() {
    const v = this.voice, fit = this.fit, [ears, a, b, sfx, one, two] = await Promise.all([`ears-${fit}.bin`, 'sounds.json', 'lead.json', 'sfx.mp3', v + '.mp3', `lead-${v}.mp3`].map(n => this.get(n)));
    if (this.fitted !== fit) { this.fitted = fit; this.table = new Ears(this.ac, ears); this.wet.buffer = this.table.wet; }
    this.map = { ...a, lines: { ...a.lines, ...b.lines }, f: { ...a.f, ...b.f }, m: { ...a.m, ...b.m } }; this.more = b.lines; this.buf.sfx = sfx; this.buf[v] = one; this.buf[v + '2'] = two; this.ready = true;
    Promise.all(['shout.json', `shout-${v}.mp3`].map(n => this.get(n))).then(([s, b]) => { this.shout = s; this.buf[v + '3'] = b; }).catch(() => {}); // 외치는 목소리. 없으면 보통 목소리로 말한다
    Promise.all(['next.json', `next-${v === 'f' ? 'm' : 'f'}.mp3`].map(n => this.get(n))).then(([s, b]) => { if (this.voice === v) { this.hails = s; this.buf.next = b; } }).catch(() => {});
  }
  route() {
    if (!this.ac || this.way === this.ear) return; this.way = this.ear; const one = this.ear === 'one'; for (const n of [this.feet[0].dull, this.feet[1].dull, this.tone, this.toneV, this.air]) n.disconnect(); this.air.connect(this.toneV);
    for (const f of this.feet) if (one) f.dull.connect(this.duck); else { f.dull.connect(f.spot.in); f.dull.connect(this.wetFeet); }
    if (one) { this.tone.connect(this.out); this.toneV.connect(this.out); } else { this.tone.connect(this.head.in); this.tone.connect(this.wetHead); this.toneV.connect(this.headV.in); this.toneV.connect(this.wetHead); this.air.connect(this.wetTalk); for (const e of this.echo) this.air.connect(e.w); }
  }
  run(on) { this.on = on; if (this.ac) { if (on) this.at = this.gap; this.nextStep = this.ac.currentTime + .1; this.bus.gain.setTargetAtTime(on ? this.quiet ? .7 : 1 : 0, this.ac.currentTime, .15); if (!on) this.hush(); } }
  place() {
    const T = this.ac.currentTime, W = this.warm, H = this.hunt, V = this.win, Q = this.calm * (1 - H), P = this.brush; const K = 1 - Math.exp(-Math.min(.2, T - (this.atT ?? 0)) / .15), L = this.level; this.at = L ? this.at + (this.gap - this.at) * K : this.gap; this.atV = this.other ? this.atV + (this.far - this.atV) * K : this.at; this.atT = T; // 자리를 매끄럽게 옮긴다
    const a = Math.abs(this.at), h = this.heard ?? a, t = this.ac.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .1), z = -this.at;
    const aV = Math.abs(this.atV), dim = z => Math.max(0, Math.min(1, (z - .2) / 1.5)), back = dim(z); // 뒤는 귓바퀴에 가려 어둡다. 앞의 밝기는 귀 울림 표에 들어 있다
    if (this.table) for (const x of [this.feet[0].spot, this.feet[1].spot, this.head]) x.move(this.table, this.at); if (this.table) this.headV.move(this.table, this.atV);
    const aside = g => { const u = Math.max(0, Math.min(1, g / 5)); return 1 - u * u * (3 - 2 * u); }, off = aside(this.at); // 앞으로 갈수록 정면으로 모인다
    this.lean.set(this.side * off * (.6 + .2 * V) / (1 + a / 5), t); this.headLean.set(this.side * off * (.5 + .25 * V) / (1 + a / 6), t); set(this.wind.frequency, 350 + 1150 * V); this.leanV.set(this.side * aside(this.atV) * (.5 + .25 * V) / (1 + aV / 6), t); set(this.toneV.gain, -7 * dim(-this.atV)); set(this.gust.gain, L * GUST * V * V * (this.quiet ? .7 : 1)); set(this.tone.gain, -7 * back); for (const f of this.feet) { set(f.dull.gain, -6 * back); set(f.low.frequency, Math.max(1100, 14000 / (1 + h / (12 + 6 * H))) * (1 - .4 * W * (1 - H))); set(f.deep.gain, 4 * W + (3 - 2 * W) * V); }
    set(this.wetFeet.gain, this.on ? .09 * Math.sqrt(1 + h / 5) * Math.min(1, .3 + h / 20) : 0); set(this.wetHead.gain, .06);
    set(this.breath.gain, L * Math.max(0, Math.min(1, (1.8 + 5.7 * H - this.at) / (1.2 + 3 * H))) * .92 / (1 + Math.max(0, a - .5) / (z > 0 ? 5 : 3.5)) * (1 - .88 * Q) * (1 + .25 * P + .25 * V)); set(this.cloth.gain, L * Math.exp(-this.at * this.at / 2.5) * (1 - .6 * Q) * (1 + 1.2 * P)); // 옷 스치는 소리는 바로 옆에서만 은은하게
    const r = Math.max(0, Math.min(1, (aV - 8) / 40)); set(this.thin.frequency, 80 + 340 * r); set(this.edge.gain, 4 * r); set(this.air.frequency, 14000 - 9000 * r); set(this.wetTalk.gain, .12 * r); set(this.echo[0].g.gain, .11 * r); set(this.echo[1].g.gain, .04 * r);
    set(this.hey.gain, 1.15 / (1 + Math.min(a, 40) / 28)); set(this.talk.gain, (this.quiet ? .8 : 1.15) / (1 + Math.min(aV, 40) / 28) / (1 + Math.max(0, Math.min(aV, 120) - 20) / 45)); // 멀수록 계속 작아진다. 120m 부터는 알아들을 만큼 남긴다
  }
  clip(buf, [at, len], t, gain, rate, dest) { const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(dest); s.start(t, at, len); return s; }
  one(a) { return a[Math.floor(Math.random() * a.length)]; }
  tick() {
    const ac = this.ac, now = ac.currentTime; if (this.on && ac.state !== 'running' && Date.now() - (this.tried || 0) > 2000) { this.tried = Date.now(); ac.resume().catch(() => {}); } // 전화가 끝나면 소리를 되살린다
    this.place(); if (!this.on || !this.ready) return; if (this.nextStep < now - .3) this.nextStep = now + .05;
    while (this.nextStep < now + .16) {
      const t = this.nextStep, still = !this.cad, old = this.old, H = this.hunt, V = this.win, E = old ? 0 : Math.max(this.effort, .85 * H), W = this.warm, P = this.brush, R = Math.random, side = this.foot % 2 ? 1.03 : .97;
      this.sway = this.sway * .9 + (R() - .5) * .09; // 사람처럼 몇 걸음에 걸쳐 힘이 실렸다 빠진다
      const N = this.other, l = this.level * (this.firm ? c4(this.foot) : old ? .85 + R() * .3 : (.93 + R() * .14 + this.sway) * side) * (1 + .12 * V) / Math.pow(1 + (this.heard ?? Math.abs(this.gap)) / (5 + 3 * H), 1.15), left = this.foot % 2, iv = still ? .85 : 60 / this.cad, low = this.feet[left].low, bend = 1 + .06 * V * Math.tanh(this.at); // 다가올 때 높고 지나가면 낮다
      if (!still) { // 멈춰 서 있을 때는 숨소리만 낸다
      const o = ac.createOscillator(), g = ac.createGain();
      // 처음에는 가볍고, 지치거나 치고 나갈 때는 무겁다. 발이 잘 맞을수록 더 깊고 길게 울린다
      const n = (1 - .08 * E - .06 * W) * (N ? .88 : 1), len = .1 + .04 * W; o.frequency.setValueAtTime((left ? 118 : 106) * n, t); o.frequency.exponentialRampToValueAtTime(46 * n, t + .08); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.5 * l * (old ? 1 : .85 + .35 * E + .25 * W + .15 * P), t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(low); o.start(t); o.stop(t + len + .02);
      const S = old ? this.map.step.slice(0, 6) : this.map.step; let s; do s = this.one(S); while (this.used.includes(s)); this.used.push(s); while (this.used.length > (old ? 1 : 8)) this.used.shift(); this.clip(this.buf.sfx, s, t, 1.5 * l * (old ? 1 : .93 + .1 * E - .1 * W + .15 * P), bend * (N ? .9 : 1) * (left ? 1.05 : .98) * (old ? 1 : 1.02 - .06 * E) * (.95 + Math.random() * .1), low);
      }
      if (!still) { // 옷은 발이 닿으며 몸이 눌릴 때 스친다. 팔이 번갈아 움직여 한 번은 크고 한 번은 작다
        this.clip(this.buf.sfx, this.one(this.map.cloth), t + .015, (left ? .58 : .4) * (.8 + Math.random() * .4), .9 + Math.random() * .2, this.cloth);
        for (const [p, d] of [[this.bob.gain, .14], [this.bobV.gain, N ? 0 : .14]]) { p.setTargetAtTime(1 - d, t, .015); p.setTargetAtTime(1 + .4 * d, t + .08, .05); }
      }
      this.hard = Math.max(this.effort, .85 * H) > (this.hard ? .4 : .55); // 편할 때는 세 걸음마다, 힘들 때는 두 걸음마다 숨을 쉰다
      const puff = ++this.puff >= (this.hard || still ? 2 : 3); if (puff) { this.puff = 0; this.exhale ^= 1; }
      if (puff && !(this.talking && (!N || this.hailing))) { const c = this.exhale, k = c ? 'out' : 'in', B = this.map.breath[N ? this.voice === 'f' ? 'm' : 'f' : this.voice][k]; // 다음 사람은 다른 목소리의 숨과 조금 더 묵직한 발소리를 낸다
        const h = B.length / 2, g = ac.createGain(); g.connect(this.breath); this.last = { g, t, in: !c }; // 앞의 절반은 편한 숨, 뒤의 절반은 조금 찬 숨
        this.clip(this.buf.sfx, this.one(this.hard ? B.slice(h) : B.slice(0, h)), t, (c ? .5 : .3) * (1 + .5 * Math.max(this.effort, .85 * H)) * (.85 + Math.random() * .3), (.96 + Math.random() * .1), g); }
      this.foot++; this.nextStep += iv * (1 + (this.firm ? 0 : (Math.random() - .5) * .03));
    }
  }
  say(k, pace, then, pick) { // pick: 고르지 않고 정해진 문장을 읽는다
    // 읽은 문장을 돌려준다. pace(초)나 then([[이름, 번호]…])을 주면 이어서 말한다
    const L = this.map?.lines[k]; if (!this.ready || !L) return ''; if (!this.bags[k]?.length) this.bags[k] = L.map((x, i) => i).filter(i => (this.goal === 330 || !L[i].includes('오분 삼십초')) && !(this.strict && /기다려 줄게|뛸게|늦출게|어디 안 가|여기 있어/.test(L[i]))).sort(() => Math.random() - .5);
    if (!this.bags[k].length) this.bags[k] = L.map((x, i) => i); // 모두 걸러지면 있는 말을 그대로 쓴다(밤길 안내)
    this.hush(); const i = pick ?? this.bags[k].pop(), t = this.ac.currentTime; this.duck.gain.setTargetAtTime(this.low(), t, .12); this.gasp(t, this.voice);
    const list = [[k, i], ...(pace ? [['pace', Math.round((pace - 190) / 10)]] : []), ...(then || [])].filter(([a, b]) => this.map[this.voice][a]?.[b]); let at = t + .2;
    const far = Math.abs(this.gap) > 25 && this.buf[this.voice + '3'] !== undefined, loud = (a, b) => far && this.shout?.[this.voice][a]?.[b]; // 멀면 외친다
    const all = list.map(([a, b]) => { const x = loud(a, b), c = x || this.map[this.voice][a][b], s = this.clip(this.buf[this.voice + (x ? '3' : this.more[a] ? '2' : '')], c, at, 1, 1, this.talk); at += c[1] + .08; return s; }), s = all.at(-1);
    this.before = all.slice(0, -1); this.hailing = false; return this.speak(s, list.map(([a, b]) => (loud(a, b) ? this.shout : this.map).lines[a][b]).join(' '));
  }
  // 입은 하나다. 말하기 직전에 내쉬던 숨을 거두고 짧게 들이쉰다. 이미 들이쉬는 중이면 그대로 잇는다
  gasp(t, v) {
    const b = this.last; if (b && b.in && t - b.t < .35) return; if (b) b.g.gain.setTargetAtTime(0, t, .03);
    if (!this.on || this.gap > 8) return; const B = this.map.breath[v].in, h = B.length / 2; this.clip(this.buf.sfx, this.one(this.hard ? B.slice(h) : B.slice(0, h)), t, .34, 1.5, this.breath);
  }
  low() { return .6 + .25 * Math.exp(-Math.abs(this.at) / 3); } // 말하는 동안 발소리를 낮추는 정도. 바로 옆에서는 조금만 낮춰야 말이 해설처럼 뜨지 않는다
  speak(s, text) {
    this.talking = s;
    s.onended = () => { if (this.talking === s) { this.talking = null; this.exhale = 1; this.puff = 9; this.duck.gain.setTargetAtTime(1, this.ac.currentTime, .3); } }; return text;
  }
  // 다음 사람이 나타나며 자기 페이스를 알려 준다. 친구와 다른 목소리의 존댓말로, 두 가지 말을 번갈아 쓴다
  hail(sec) {
    const i = Math.round((sec - 190) / 10), k = this.kind = this.kind === 'a' ? 'b' : 'a', c = this.hails?.[this.voice === 'f' ? 'm' : 'f'][k][i]; if (!this.ready || !c || this.buf.next === undefined) return '';
    this.hush(); const t = this.ac.currentTime; this.duck.gain.setTargetAtTime(this.low(), t, .12); this.gasp(t, this.voice === 'f' ? 'm' : 'f'); this.before = []; this.hailing = true; return this.speak(this.clip(this.buf.next, c, t + .2, 1, 1, this.hey), this.hails.lines[k][i]);
  }
  hush() { if (this.talking) { for (const s of [...(this.before || []), this.talking]) try { s?.stop(); } catch {} this.talking = this.before = null; } this.duck?.gain.setTargetAtTime(1, this.ac.currentTime, .1); }
  // 귀에 맞는 번호를 고를 때: 친구가 뒤에서 와서 오른쪽을 지나 앞으로 간다
  async pass() {
    this.stopPass(); const id = this.passing = {}; await this.open(); if (this.passing !== id) return; const t0 = Date.now(), path = s => s < 4 ? -8 * (1 - s / 4) ** 1.5 : s < 5 ? 0 : 8 * ((s - 5) / 4) ** 1.5;
    this.gap = -8; this.heard = null; this.warm = this.calm = this.brush = this.hunt = this.win = 0; this.old = false; this.effort = .5; this.cad = 180; this.firm = false; this.place(); this.run(true); id.timer = setInterval(() => { const s = (Date.now() - t0) / 1000; if (s > 9) this.stopPass(); else this.gap = path(s); }, 50);
  }
  stopPass() { const p = this.passing; if (!p) return; this.passing = null; if (p.timer) { clearInterval(p.timer); this.run(false); } }
}
