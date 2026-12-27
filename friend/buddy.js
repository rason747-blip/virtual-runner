// 같이 뛰는 친구의 판단. 화면이나 소리와 분리해 두어 test/friend.test.js 에서 가상 러너로 시험한다.

// 친구의 위치와 속도. soft 가 아니면 목표 페이스를 그대로 지킨다.
// soft 면 뒤처진 나를 이끈다: 돌아오기(back) → 지금 속도보다 조금 빠르게 끌기(pull) → 쉬기(rest) → 목표 낮추기, 여유가 생기면 다시 올리기
const COACH = { far: 15, farFor: 30, near: 8, nearFor: 120, pull: 60, step: 1.03, rest: 75, restMax: 180, raise: 180, max: 630, hotMax: 60 };
class Friend {
  constructor(goalPace, soft = true) {
    this.base = this.goal = goalPace; this.soft = soft; this.d = 2; this.phase = 'cruise'; this.at = this.t = 0; this.slope = 1; // slope: 오르막이면 1보다 작다
    this.far = this.near = this.easy = this.strong = 0; this.fails = this.pulls = this.hots = this.hotAt = 0; this.lagging = this.tight = this.raised = false;
    this.avg = this.long = null; this.wait = COACH.raise; this.flat = this.from = this.ref = 0; this.was = 0; this.saves = [];
  }
  get v() { return 1000 / this.goal * this.slope; }
  go(phase) { this.phase = phase; this.at = this.t; this.from = this.flat; this.ref = this.avg; this.far = this.near = 0; }
  // 심박수가 높다는 신호. 끌지 않고 곧바로 쉬어 간다
  calm() { if (!this.soft || this.phase === 'rest') return; if (this.t - this.hotAt > 600) this.hots = 0; this.hots++; this.hotAt = this.t; if (this.lagging) this.fails++; this.go('rest'); }
  lower() {
    this.tight = !this.lagging; // 심박수 때문에 낮췄으면 심박수에 여유가 있을 때만 되돌린다
    const own = 1000 / this.long, to = Math.min(this.goal + 20, Math.max(this.goal + 10, own)), p = Math.floor(to / 10) * 10;
    this.goal = Math.min(COACH.max, p > this.goal ? p : p + 10); if (this.raised) this.wait *= 2; this.raised = false; this.fails = 1; this.hots = 0; this.lagging = false; this.easy = this.strong = 0;
  }
  beside(speed, gap, to) { return Math.max(speed * .5, Math.min(speed * 1.15 + .2, speed + (to - gap) * .25)); }
  // 걷거나 멈췄거나 신호가 끊긴 동안. 뒤처진 것으로 세지 않고 곁에 있는다
  hold(dt, mine, speed, still) {
    const gap = this.d - mine; this.was = mine; if (!this.soft) { this.d += this.v * dt; return; }
    this.d += still ? 0 : this.beside(speed, gap, 1.5) * dt; this.far = this.near = 0; if (this.phase === 'pull') this.go('pull');
  }
  // dt 초, mine 내 거리, speed 내 속도, hot 심박수 높음, roomy 심박수 여유, late 마지막 500m. 할 말이 있으면 {say, pace}
  step(dt, mine, speed, { hot = false, roomy = false, late = false } = {}) {
    const moved = Math.max(0, mine - this.was); this.was = mine; if (!this.soft) { this.d += this.v * dt; return null; }
    const even = speed / this.slope, ema = (old, tau) => old === null ? even : old + (even - old) * (1 - Math.exp(-dt / tau)), plain = 1000 / this.goal; // even, plain, flat: 평지로 환산한 값
    this.t += dt; this.flat += moved / this.slope; this.avg = ema(this.avg, 15); this.long = ema(this.long, 90);
    const gap = this.d - mine, len = this.t - this.at; let v = this.v, out = null;
    if (this.phase === 'cruise') {
      if (gap > 0) v = Math.min(gap > 10 ? v * .97 : v, speed * 1.25); // 내가 갑자기 느려져도 혼자 멀리 가지 않는다
      else if (gap < -8) v = Math.max(v * 1.03, Math.min(speed + (-8 - gap) * .06, v * 1.35)); // 내가 훨씬 빠르면 뒤에서 따라온다
      this.far = gap > COACH.far ? this.far + dt : 0; this.near = gap > COACH.near ? this.near + dt : 0;
      if (this.far > COACH.farFor || this.near > COACH.nearFor) { this.lagging = true; this.pulls = 0; this.saves = [...this.saves.filter(x => this.t - x < 720), this.t]; this.go('back'); out = { say: 'wait' }; }
      else if (this.goal > this.base && !late) {
        this.easy = this.avg > plain * (roomy ? .985 : 1.01) && !hot ? this.easy + dt : Math.max(0, this.easy - 2 * dt);
        this.strong = this.avg > 1000 / this.base * .99 && !hot && (roomy || !this.tight) ? this.strong + dt : 0;
        if (this.strong > 40 || this.easy > this.wait) {
          const p = Math.ceil((this.goal - 10) / 10) * 10, all = this.strong > 40 || p <= this.base; this.goal = all ? this.base : p; this.raised = true; this.easy = this.strong = 0; this.fails = 0;
          out = all ? { say: 'orig' } : { say: 'raise', pace: this.goal };
        }
      }
    } else if (this.phase === 'back') {
      v = this.beside(speed, gap, 2);
      if (gap < 3) { if (hot) this.calm(); else { this.go('pull'); out = { say: 'pull' }; } }
    } else if (this.phase === 'pull') {
      v = Math.min(this.v, this.ref * COACH.step * this.slope); if (gap > 6) v = Math.min(v, speed); if (gap < 1) v = Math.max(v, Math.min(speed, this.v * 1.05));
      if (len > COACH.pull) {
        const mean = (this.flat - this.from) / len;
        if (this.saves.length > 3 && !late && this.goal < COACH.max) { this.saves = []; this.lower(); this.go('cruise'); out = { say: 'lower', pace: this.goal }; } // 12분에 네 번이나 끌어야 했다면 버거운 목표다
        else if (mean > plain * .985 && gap < 6) { this.lagging = false; this.fails = 0; this.go('cruise'); out = { say: 'up' }; }
        else if (mean > this.ref * 1.015 && gap < 6 && ++this.pulls < 4) { this.go('pull'); out = { say: 'up' }; }
        else { if (this.pulls < 4) this.fails++; this.pulls = 0; this.go('rest'); out = { say: 'rest' }; }
      }
    } else { // rest
      v = this.beside(speed, gap, 1);
      if (this.lagging && len > 30 && !hot && this.avg > plain * .985) { this.lagging = false; this.go('cruise'); }
      else if (len > COACH.restMax && hot) { // 쉬어도 심박수가 안 내려간다
        if (!late && this.goal < this.base + COACH.hotMax) { this.lagging = false; this.lower(); this.go('cruise'); out = { say: 'lower', pace: this.goal }; }
        else { this.go('rest'); if (this.t - (this.eased ?? -999) > 400) { this.eased = this.t; out = { say: 'easy' }; } }
      }
      else if (len > COACH.rest && !hot) {
        const down = !late && this.goal < COACH.max && (this.lagging ? this.fails >= 2 : this.hots >= 2 && this.goal < this.base + COACH.hotMax);
        if (down) { this.lower(); this.go('cruise'); out = { say: 'lower', pace: this.goal }; }
        else if (this.lagging) { this.go('pull'); out = { say: 'pull' }; } else this.go('cruise');
      }
    }
    this.d += v * dt; return out;
  }
}

// 상황을 보고 할 말을 고른다. 말은 최소 12초 간격, 중요한 말만 예외
class Talker {
  constructor(maxBeat, goalMetres) { this.max = maxBeat; this.goal = goalMetres; this.last = -99; this.zone = ''; this.zoneAt = 0; this.hot = 0; this.slow = 0; this.hotSaid = -999; this.slowSaid = -999; this.end = 0; this.want = ''; this.wantAt = 0; }
  zoneOf(g) { // 경계에서 왔다 갔다 하지 않게, 지금 구역은 조금 넓게 본다
    const h = z => this.zone === z ? 1 : 0;
    return g > 15 - 2 * h('far') ? 'far' : g > 4.5 + h('close') ? 'mid' : g > 1.5 + h('side') ? 'close' : g >= -1.5 - h('side') ? 'side' : 'behind';
  }
  next(t, { gap, beat, speed, goalSpeed, metres, soft = false, quiet = false }) { // quiet: 친구가 이끄는 중이라 거리 이야기는 하지 않는다
    const say = (k, force) => { if (force || t - this.last > 12) { this.last = t; this.want = ''; return k; } return null; };
    if (t < 8) { this.zone = this.zoneOf(gap); this.zoneAt = t; if (this.last < 0) return say('start', true); return null; }
    if (this.goal) {
      if (this.end < 2 && metres >= this.goal) { this.end = 2; return say('done', true); }
      if (this.end < 1 && this.goal > 800 && metres >= this.goal - 500) { this.end = 1; return say('last', true); }
      if (this.end === 2) return null;
    }
    this.hot = beat !== null && beat > this.max ? this.hot || t : 0;
    if (this.hot && t - this.hot > 8 && t - this.hotSaid > 90 * (this.hots || 1)) { const k = say('heart', t - this.last > 5); if (k) { this.hots = t - this.hotSaid > 600 ? 1 : Math.min(4, (this.hots || 1) + 1); this.hotSaid = t; return k; } }
    if (quiet) { this.zone = this.zoneOf(gap); this.zoneAt = t; this.want = ''; return null; }
    this.slow = !soft && speed < goalSpeed * .82 ? this.slow || t : 0;
    if (this.slow && t - this.slow > 20 && t - this.slowSaid > 150) { const k = say('tough'); if (k) { this.slowSaid = t; return k; } }
    const z = this.zoneOf(gap), was = this.zone;
    if (z !== was) {
      this.zone = z; this.zoneAt = t; this.wantAt = t; this.again = 0;
      this.want = z === 'behind' ? 'pass' : was === 'behind' && (z === 'close' || z === 'mid') ? 'back' : z === 'far' ? 'far' : z === 'close' && (was === 'mid' || was === 'far') ? 'close' : '';
    }
    if (this.want && t - this.wantAt > 25) this.want = ''; // 늦은 말은 버린다
    if (this.want && t - this.wantAt > 2) return say(this.want);
    if (t - this.zoneAt > 25 && t - this.last > Math.min(240, 75 + 40 * (this.again || 0))) { this.again = (this.again || 0) + 1; return say(z === 'behind' ? 'behind' : z === 'far' ? 'far' : 'side'); } // 같은 상황이 이어지면 말을 점점 줄인다
    return null;
  }
}

// 손목 심박계가 잠깐 엉뚱한 값을 내는 일을 거른다. 갑자기 뛴 값은 20초 넘게 이어질 때만 믿는다
class Pulse {
  constructor() { this.v = null; this.odd = 0; this.gone = 0; }
  add(b, dt) {
    if (!b) { this.gone += dt; if (this.gone > 10) this.v = null; return this.v; }
    this.gone = 0; if (this.v !== null && Math.abs(b - this.v) > 22) { this.odd += dt; if (this.odd < 20) return this.v; }
    this.odd = 0; this.v = b; return b;
  }
}

// 달린 거리와 고도로 경사를 잰다. 약 120m 를 보고, 흔들리는 고도에 속지 않게 앞뒤 절반의 평균을 비교한다
class Slope {
  constructor() { this.a = []; this.g = 0; }
  add(d, h) {
    if (h === null || h === undefined) { this.a = []; this.g = 0; return 0; }
    const l = this.a.at(-1); if (l && d - l.d < 5) return this.g; this.a.push({ d, h }); while (this.a.length > 2 && d - this.a[0].d > 120) this.a.shift();
    if (d - this.a[0].d < 80) return this.g; const n = this.a.length, q = n >> 1, m = (x, k) => x.reduce((s, y) => s + y[k], 0) / x.length, p = this.a.slice(0, q), r = this.a.slice(n - q);
    return this.g = Math.max(-.15, Math.min(.15, (m(r, 'h') - m(p, 'h')) / (m(r, 'd') - m(p, 'd'))));
  }
}

// 달리는 중의 상황을 가린다: run 달리기, walk 걷기, stop 멈춤, lost 신호 끊김
class Buddy {
  constructor({ goal, soft = true, maxBeat = 165, metres = 0 }) {
    this.friend = new Friend(goal, soft); this.talker = new Talker(maxBeat, metres); this.max = maxBeat; this.pulse = new Pulse(); this.hill = new Slope();
    this.mode = 'run'; this.gap = 2; this.queue = null; this.said = {}; this.ran = false; this.slowFor = this.fastFor = this.stillFor = this.modeFor = this.dark = this.off = 0; this.climb = 0; this.cad = 172; this.beat = null;
    this.walkAt = Math.min(1.9, 1000 / goal * .62);
  }
  tell(t, say, every, extra) { if (!this.friend.soft && (say === 'stop' || say === 'walk')) return; if (t - (this.said[say] ?? -1e9) < every) return; this.said[say] = t; this.queue = { say, at: t, ...extra }; }
  // t 달린 시간(초), dt 지난번 뒤로 흐른 시간(초). 돌려주는 값: 할 말 {say, pace} 또는 null
  tick(t, dt, { // 휴대폰 시각이 뒤로 맞춰져도 dt 는 0 이상이어야 한다
    mine, speed, live = true, beat = null, cadence = null, height = null }) {
    const f = this.friend, k = this.talker, over = k.end === 2; this.beat = this.pulse.add(beat, dt);
    const lost = !live || dt > 5;
    if (lost) { // 신호가 없거나 화면이 잠깐 멈췄다. 거리 차이를 그대로 두었다가 돌아오면 이어 간다
      if (!this.dark) this.kept = f.d - mine; this.dark += dt; this.mode = 'lost'; this.kept += (Math.max(-3, Math.min(3, this.kept)) - this.kept) * Math.min(1, dt / 15); if (f.soft) f.d = mine + this.kept; else f.hold(dt, mine, speed, false);
      if (this.dark > 12 && !live && this.ran) this.tell(t, 'lost', 180);
    } else {
      if (this.dark) { if (f.soft) f.d = mine + this.kept; f.was = mine; if (this.dark > 12 && this.said.lost > t - this.dark - 5) this.tell(t, 'found', 60); this.dark = 0; this.mode = 'run'; this.slowFor = this.stillFor = 0; }
      this.sense(t, dt, speed, cadence);
      const g = this.hill.add(mine, height); f.slope = !f.soft ? 1 : g > .02 ? 1 / (1 + 3 * g) : g < -.02 ? 1 + Math.min(.05, -1.2 * g) : 1;
      this.climb = g > .04 ? this.climb + dt : g > .015 && this.climb > 10 ? this.climb + dt : 0;
      if (!this.climb && this.up > 40 && this.mode === 'run' && t - (this.said.hill ?? -1e9) < this.up + 30) this.tell(t, 'top', 120);
      this.up = this.climb; if (this.climb > 10 && this.mode === 'run' && t > 30) this.tell(t, 'hill', 300);
      if (over) f.d += speed * dt;
      else if (this.mode !== 'run') f.hold(dt, mine, speed, this.mode === 'stop');
      else {
        const cue = f.step(dt, mine, speed, { hot: !!k.hot && t - k.hot > 8, roomy: !!this.beat && this.beat <= this.max - 15, late: k.end > 0 });
        if (cue) this.queue = { ...cue, at: t, lead: true };
        if (t > 25 && t < 240 && f.avg > 1000 / f.base * 1.1 && this.gap < -5) this.tell(t, 'early', 100);
      }
    }
    this.gap += (f.d - mine - this.gap) * (1 - Math.exp(-Math.min(dt, 5) * .9));
    this.cad = this.mode === 'stop' ? 0 : this.mode === 'walk' ? (cadence >= 80 && cadence <= 140 ? cadence : 112) : cadence >= 140 && cadence <= 210 ? cadence + 2 : 172;
    if (over) this.queue = null;
    const say = k.next(t, { gap: this.gap, beat: t > 60 ? this.beat : null, speed, goalSpeed: f.v, metres: mine, soft: f.soft, quiet: this.mode !== 'run' || f.phase !== 'cruise' || !!this.queue });
    if (say) { if (say === 'heart' && this.mode === 'run') f.calm(); if (say === 'last' || say === 'done') this.queue = null; return { say }; }
    const q = this.queue; if (!q) return null;
    if (t - k.last > 6 && !(q.lead && (this.mode !== 'run' || this.slowFor > 2))) { this.queue = null; // 이끄는 말은 달리고 있을 때만 한다
      k.last = t; return q; }
    if (!q.pace && t - q.at > 12) this.queue = null; return null;
  }
  sense(t, dt, speed, cadence) {
    this.modeFor += dt; const walking = speed < this.walkAt || cadence > 60 && cadence < 138 && speed < this.walkAt * 1.2;
    this.stillFor = speed < .6 ? this.stillFor + dt : 0; this.slowFor = walking ? this.slowFor + dt : 0; this.fastFor = walking ? 0 : this.fastFor + dt;
    const to = m => { this.mode = m; this.modeFor = 0; };
    if (this.fastFor > 20) this.ran = true; // 뛰기 전 몸풀기 걷기에는 말을 걸지 않는다
    if (this.mode !== 'stop' && this.stillFor > 3) { this.rested = this.mode === 'walk' ? this.rested : 0; to('stop'); }
    else if (this.mode === 'stop' && speed > .9) to('walk');
    else if (this.mode === 'run' && this.slowFor > 7) { this.rested = 0; to('walk'); }
    else if (this.mode === 'walk' && this.fastFor > 4) { if (this.ran && this.rested > 20) this.tell(t, 'again', 60); to('run'); }
    if (this.mode !== 'run') this.rested += dt;
    if (this.ran && this.mode === 'stop' && this.modeFor > 8) this.tell(t, 'stop', 240);
    if (this.ran && this.mode === 'walk' && this.modeFor > 10 && this.rested < 40) this.tell(t, 'walk', 300);
  }
}
