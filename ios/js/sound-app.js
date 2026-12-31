// sound.js 의 말 고르기는 그대로 쓰고, 소리를 내는 부분만 앱의 소리 엔진으로 바꾼다
{
  const P = FriendSound.prototype, param = { gain: { setTargetAtTime() { } } }; let have = '', fitted = '', spots = false;
  P.open = async function () { APP.snd = this; this.ac ||= { currentTime: 0, state: 'running', resume: async () => { } }; this.duck = param; if (!N.audio()) throw Error('소리'); return this.load(); };
  P.load = async function () {
    if (fitted !== this.fit) { if (!N.ears(+this.fit)) throw Error('귀 울림'); fitted = this.fit; }
    const v = this.voice; if (have === v) return; const a = JSON.parse(N.read('sounds.json')), b = JSON.parse(N.read('lead.json')); if (!N.voice(v)) throw Error('목소리');
    if (!spots) { spots = true; a.step.forEach((x, i) => N.spot(0, i, x[0], x[1])); a.step2.forEach((x, i) => N.spot(3, i, x[0], x[1])); ['f', 'm'].forEach((g, j) => ['in', 'out'].forEach((k, q) => a.breath[g][k].forEach((x, i) => { N.spot(1 + q + 3 * j, i, x[0], x[1]); N.spot(7 + q + 3 * j, i, x[2], 0); }))); }
    this.map = { ...a, lines: { ...a.lines, ...b.lines }, f: { ...a.f, ...b.f }, m: { ...a.m, ...b.m } }; this.more = b.lines; this.shout = JSON.parse(N.read('shout.json')); this.buf = { sfx: 0, [v]: 1, [v + '2']: 2, [v + '3']: 3, next: 4 }; this.hails = JSON.parse(N.read('next.json')); have = v; this.ready = true;
  };
  P.route = P.place = P.tick = () => { }; P.gasp = function (t, v) { return this.on && this.gap <= 8 && !(this.other && v === this.voice) ? .34 : .05; }; // 말하기 전의 들숨은 엔진이 낸다
  P.run = function (on) { this.on = on; if (!on && this.ac) this.hush(); };
  P.clip = function (slot, [at, len], t) { N.say(slot, at, len, t); return { stop() { N.hush(); }, onended: null }; };
}
