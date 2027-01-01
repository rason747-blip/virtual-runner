// 같이 뛰는 친구의 판단. 화면이나 소리와 분리해 두어 test/friend.test.js 에서 가상 러너로 시험한다.

// 친구의 위치와 속도. soft 가 아니면 목표 페이스를 그대로 지킨다.
// soft 면 뒤처진 나를 이끈다: 돌아오기(back) → 지금 속도보다 조금 빠르게 끌기(pull) → 쉬기(rest) → 목표 낮추기, 여유가 생기면 다시 올리기
const SIDE = .7; // 출발할 때 친구의 자리. 바로 오른쪽에서 들려야 '오른쪽에 두고 뛰어'라는 첫마디가 맞는다
const COACH = { far: 15, farFor: 30, near: 8, nearFor: 120, pull: 60, step: 1.03, rest: 75, restMax: 180, raise: 180, max: 630, hotMax: 60 };
class Friend {
  constructor(goalPace, soft = true) {
    this.base = this.goal = goalPace; this.soft = soft; this.d = SIDE; this.phase = 'cruise'; this.at = this.t = 0; this.slope = 1; // slope: 오르막이면 1보다 작다
    this.far = this.near = this.easy = this.strong = 0; this.fails = this.pulls = this.hots = this.hotAt = 0; this.lagging = this.tight = this.raised = false;
    this.avg = this.long = null; this.wait = COACH.raise; this.flat = this.from = this.ref = 0; this.was = 0; this.saves = []; this.owe = 0; this.lead = 0; this.chaseAt = -1e9; this.chase = 0; this.quick = null; this.lure = this.home = 0; this.lureAt = -1e9; this.hardAt = -1e9; this.side = false; // side: 앞서거나 쫓지 않고 옆에만 있는다
  }
  get v() { return 1000 / this.goal * this.slope; }
  go(phase, hard = false) { if (hard || phase === 'back' || phase === 'pull') this.hardAt = this.t; this.phase = phase; this.at = this.t; this.from = this.flat; this.ref = this.avg; this.far = this.near = 0; }
  // 심박수가 높다는 신호. 끌지 않고 곧바로 쉬어 간다
  calm() { if (!this.soft || this.phase === 'rest') return; if (this.t - this.hotAt > 600) this.hots = 0; this.hots++; this.hotAt = this.t; if (this.lagging) this.fails++; this.go('rest', true); }
  lower() {
    this.hardAt = this.t;
    this.tight = !this.lagging; // 심박수 때문에 낮췄으면 심박수에 여유가 있을 때만 되돌린다
    const own = 1000 / this.long, to = Math.min(this.goal + 20, Math.max(this.goal + 10, own)), p = Math.floor(to / 10) * 10;
    this.goal = Math.min(COACH.max, p > this.goal ? p : p + 10); if (this.raised) this.wait *= 2; this.raised = false; this.fails = 1; this.hots = 0; this.lagging = false; this.easy = this.strong = 0;
  }
  beside(speed, gap, to) { return Math.max(speed * .5, Math.min(speed * 1.15 + .2, speed + (to - gap) * .25)); }
  // 승부 중에도 내 평균 속도는 계속 잰다
  track(dt, mine, speed) {
    const moved = Math.max(0, mine - this.was), even = speed / this.slope, ema = (old, tau) => old === null ? even : old + (even - old) * (1 - Math.exp(-dt / tau)); this.was = mine;
    this.t += dt; this.flat += moved / this.slope; this.avg = ema(this.avg, 15); this.quick = ema(this.quick, 6); this.long = ema(this.long, 90);
  }
  // 목표 페이스를 지키는 친구. 승부로 앞뒤가 바뀐 만큼(owe)은 천천히 제자리로 돌아간다
  keep(dt) { const x = Math.sign(this.owe) * Math.min(Math.abs(this.owe), this.v * .15 * dt); this.owe -= x; this.d += this.v * dt - x; }
  // 걷거나 멈췄거나 신호가 끊긴 동안. 뒤처진 것으로 세지 않고 곁에 있는다
  hold(dt, mine, speed, still) {
    const gap = this.d - mine; this.was = mine; if (!this.soft) { this.keep(dt); return; }
    this.d += still ? 0 : this.beside(speed, gap, 1.5) * dt; this.far = this.near = 0; if (this.phase === 'pull') this.go('pull');
  }
  // dt 초, mine 내 거리, speed 내 속도, hot 심박수 높음, roomy 심박수 여유, late 마지막 500m. 할 말이 있으면 {say, pace}
  step(dt, mine, speed, { hot = false, roomy = false, late = false } = {}) {
    this.track(dt, mine, speed); if (!this.soft) { this.keep(dt); return null; }
    const plain = 1000 / this.goal; // plain, flat, avg, long: 평지로 환산한 값
    const gap = this.d - mine, len = this.t - this.at; let v = this.v, out = null;
    if (this.phase === 'cruise') {
      const fit = !this.side && !this.chase && Math.abs(gap) < 3.5;
      // 옆에서 뛰던 내가 느려지면 말없이 반걸음 앞에서 끌고, 속도가 돌아오면 다시 옆으로 온다
      if (this.lure) { this.lure = Math.max(0, this.lure - dt); if (this.quick > plain * .99) { this.lure = 0; this.home = 15; } if (!this.lure) this.lureAt = this.t; }
      else if (fit && !hot && this.t > 60 && this.t - this.lureAt > 60 && this.quick < plain * .965 && this.quick > plain * .75) { this.lure = 40; this.home = 0; }
      this.home = Math.max(0, this.home - dt);
      if (this.side && gap < 2) v = this.beside(speed, gap, 1);
      else if (this.lure) v = this.beside(speed, gap, 2.6);
      else if (this.home) v = this.beside(speed, gap, .7);
      else if (fit) v *= 1 + Math.max(-.008, Math.min(.008, (.7 - gap) * .02)); // 잘 맞을 때는 바로 옆자리를 지킨다. 목표 페이스에서 1% 안쪽만 움직인다
      else if (gap > 0) v = Math.min(gap > 10 ? v * .97 : v, speed * 1.25); // 내가 갑자기 느려져도 혼자 멀리 가지 않는다
      else if (gap < -8) v = Math.max(v * 1.03, Math.min(speed + (-8 - gap) * .06, v * 1.35)); // 내가 훨씬 빠르면 뒤에서 따라온다
      // 추월당하면 한동안 뒤에 있다가 발소리가 들리게 다시 바짝 따라온다
      this.lead = gap < -4 ? this.lead + dt : 0;
      if (this.chase) { this.chase -= dt; v = this.beside(speed, gap, -1.3); if (gap > -2.2 && !this.near2) { this.near2 = true; this.chase = 15; out = { say: 'chase' }; } if (this.chase <= 0) this.chase = 0; }
      else if (this.lead > 40 && this.t - this.chaseAt > 300 && !hot && this.t > 90) { this.chaseAt = this.t; this.chase = 40; this.near2 = false; }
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
        const down = !late && this.goal < COACH.max && (this.lagging ? this.fails >= 2 : this.hots >= 3 && this.goal < this.base + COACH.hotMax);
        if (down) { this.lower(); this.go('cruise'); out = { say: 'lower', pace: this.goal }; }
        else if (this.lagging) { this.go('pull'); out = { say: 'pull' }; } else this.go('cruise');
      }
    }
    this.d += v * dt; return out;
  }
}

// 존2: 친구의 자리를 거리가 아니라 내 심박수로 정한다. 범위 안이면 바로 옆, 넘으면 뒤로, 못 미치면 앞으로 간다
// 심박수는 늦게 오르므로 오르는 빠르기를 보고 넘기 전에 먼저 조금 처진다. 심박수가 없으면 그동안 존2에서 뛰던 속도와 견준다
const ZONE = { ahead: 20, warm: 240, fast: 1.07, slow: .92, back: 12, front: 14, over: 5, under: 8, rise: 3, again: [0, 45, 90, 180, 300], calm: 75 }; // calm: 멈췄다 다시 뛸 때 심박수가 돌아오기를 기다리는 시간
class Zone {
  constructor({ lo, hi, time = 0 }) {
    this.lo = lo; this.hi = hi; this.time = time; this.ref = 0; this.sure = 0; this.gap = SIDE; this.effort = .12; this.h = null; this.off = 0; this.kind = 'in'; this.by = ''; this.held = 0; this.ring = []; this.n = 0; this.up = 0;
    this.ready = this.been = this.over = this.told = false; this.inside = this.known = 0; this.times = 0; this.last = 0; this.at = {}; // inside: 존2에 머문 시간, known: 심박수를 안 시간
  }
  // beat 심박수(없으면 null), avg 최근 평균 속도, still 멈춰 있음, walk 걷는 중. 할 말이 있으면 {say, pick}
  step(t, dt, { beat, avg, still = false, walk = false }) {
    if (beat) { this.h = this.h === null ? beat : this.h + (beat - this.h) * (1 - Math.exp(-dt / 4)); this.n += dt; if (this.n >= 2) { this.n = 0; const r = this.ring; r.push(this.h); if (r.length > 15) r.shift(); const m = a => a.reduce((x, y) => x + y, 0) / a.length; this.up = r.length < 15 ? 0 : Math.max(0, Math.min(8, (m(r.slice(-5)) - m(r.slice(0, 5))) / 20 * ZONE.ahead)); } }
    else { this.h = null; this.ring = []; this.up = 0; }
    const h = this.h, was = this.kind, q = avg / this.ref, { lo, hi } = this; let kind = 'in', far = 0, by = '';
    if (h !== null) { if (h >= lo) this.ready = this.been = true; else if (t > ZONE.warm) this.ready = true; } // 처음에는 심박수가 낮은 것이 당연하므로 재촉하지 않는다
    if (still) { this.wait = t + ZONE.calm; kind = 'in'; }
    else if (h !== null && h > (was === 'over' && this.by === 'h' ? hi - 1 : hi)) { kind = 'over'; far = Math.max(0, h - hi); by = 'h'; }
    else if (h !== null && this.ready && t > (this.wait || 0) && h < (was === 'under' && this.by === 'h' ? lo + 1 : lo)) { kind = 'under'; far = Math.max(0, lo - h); by = 'h'; }
    else if (h !== null && h > (lo + hi) / 2 && h + this.up > hi) { kind = 'rise'; by = 'h'; }
    else if (h === null && this.sure > 120) { const f = was === 'over' ? .02 : 0, s = was === 'under' ? .02 : 0;
      if (q > ZONE.fast - f) { kind = 'over'; far = Math.max(0, q - ZONE.fast) * 60; by = 'p'; } else if (t > (this.wait || 0) && q < ZONE.slow + s) { kind = 'under'; far = Math.max(0, ZONE.slow - q) * 60; by = 'p'; } }
    if (kind !== was || by !== this.by) { this.held = 0; if (kind !== 'rise' && !(was === 'rise' && kind === 'over')) this.times = 0; } else this.held += dt; this.kind = kind; this.by = by; this.far = far;
    if (!this.over) { if (h !== null) { this.known += dt; if (h >= lo && h <= hi) this.inside += dt; } }
    if (h !== null && h >= lo && h <= hi && !still && !walk && avg > 1.2) { this.sure += dt; this.ref = this.ref ? this.ref + (avg - this.ref) * Math.min(1, dt / 120) : avg; } // 존2에 있을 때의 속도를 익혀 두었다가 심박수가 끊기면 쓴다
    const to = kind === 'over' ? -Math.min(ZONE.back, 3 + far * .8) : kind === 'under' ? Math.min(ZONE.front, 3.5 + far * .7) : kind === 'rise' ? -2.2 : SIDE, d = Math.min(dt, 5);
    this.gap += Math.max(-1.5 * d, Math.min(1.5 * d, (to - this.gap) * (1 - Math.exp(-d / 2.5))));
    this.effort += ((kind === 'over' ? Math.min(1, .6 + far / 25) : kind === 'rise' ? .4 : .12) - this.effort) * (1 - Math.exp(-d / 5)); // 숨소리가 내 몸의 거울이다
    if (this.over) return null; if (this.time && t >= this.time) { this.over = true; return { say: 'zdone' }; }
    if (t < 12 || still || t - this.last < 8) return null; const since = k => t - (this.at[k] ?? -1e9), out = (k, say, pick) => { this.at[k] = this.last = t; return { say, pick }; };
    if (kind === 'over' && this.held >= ZONE.over && (by === 'p' || h > hi) && since('over') >= Math.max(45, ZONE.again[Math.min(4, this.times)])) { this.times++; this.told = true; return out('over', by === 'p' || h > hi + (hi - lo) ? 'zfast' : 'zover'); }
    if (kind === 'under' && this.held >= ZONE.under && since('under') >= Math.max(45, ZONE.again[Math.min(4, this.times)])) { this.times++; this.told = true; return by === 'p' || h < lo - (hi - lo) ? out('under', 'zslow') : out('under', 'zunder', this.been ? undefined : 1); }
    if (kind === 'rise' && this.held >= ZONE.rise && since('rise') > 120 && since('over') > 60) return out('rise', 'zup');
    if (kind === 'in' && this.been && this.held > 5 && h !== null && h >= lo && (this.told || !this.at.in && t > 90 && this.held > 20) && since('in') > 300) { this.told = false; return out('in', 'zin'); }
    return null;
  }
}

// 상황을 보고 할 말을 고른다. 말은 최소 12초 간격, 중요한 말만 예외
class Talker {
  constructor(goalMetres) { this.goal = goalMetres; this.last = -99; this.zone = ''; this.zoneAt = 0; this.hot = 0; this.slow = 0; this.hotSaid = -999; this.slowSaid = -999; this.end = 0; this.want = ''; this.wantAt = 0; this.calm = 1; }
  zoneOf(g) { // 경계에서 왔다 갔다 하지 않게, 지금 구역은 조금 넓게 본다
    const h = z => this.zone === z ? 1 : 0;
    return g > 15 - 2 * h('far') ? 'far' : g > 4.5 + h('close') ? 'mid' : g > 1.5 + h('side') ? 'close' : g >= -1.5 - h('side') ? 'side' : 'behind';
  }
  next(t, { gap, hot, speed, goalSpeed, metres, soft = false, quiet = false, away = false }) { // quiet: 친구가 이끄는 중이라 거리 이야기는 하지 않는다
    const say = (k, force) => { if (force || t - this.last > 12) { this.last = t; this.want = ''; return k; } return null; };
    if (t < 8) { this.zone = this.zoneOf(gap); this.zoneAt = t; if (this.last < 0) return say('start', true); return null; }
    if (this.goal) {
      if (this.end < 2 && metres >= this.goal) { this.end = 2; return say('done', true); }
      if (this.end < 1 && this.goal > 800 && metres >= this.goal - 500) { this.end = 1; return say('last', true); }
      if (this.end === 2) return null;
    }
    this.hot = hot ? this.hot || t : 0;
    if (this.hot && t - this.hotSaid > 90 * (this.hots || 1)) { const k = say('heart', t - this.last > 5); if (k) { this.hots = t - this.hotSaid > 600 ? 1 : Math.min(4, (this.hots || 1) + 1); this.hotSaid = t; return k; } }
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
    if (away) return null; // 30m 밖에서는 Behind 가 말한다
    if (t - this.zoneAt > 25 && t - this.last > this.calm * Math.min(240, 75 + 40 * (this.again || 0))) { this.again = (this.again || 0) + 1; return say(z === 'behind' ? 'behind' : z === 'far' ? 'far' : 'side'); } // 같은 상황이 이어지면 말을 점점 줄인다
    return null;
  }
}

// 손목 심박계가 잠깐 엉뚱한 값을 내는 일을 거른다. 갑자기 뛴 값은 20초 넘게 이어질 때만 믿는다
class Pulse {
  constructor() { this.v = null; this.odd = 0; this.gone = 0; }
  add(b, dt, cadence = null) {
    if (!b) { this.gone += dt; if (this.gone > 10) this.v = null; return this.v; }
    this.gone = 0; if (this.v !== null && Math.abs(b - this.v) > 22) { this.odd += dt; if (this.odd < 20 || this.odd < 120 && b > this.v && cadence > 0 && Math.abs(b - cadence) < 5) return this.v; } // 손목 심박계가 발걸음 박자를 심박수로 잘못 읽은 것 같으면 더 오래 의심한다
    this.odd = 0; this.v = b; return b;
  }
}

// 심박수를 어떻게 반영할지. 사람마다 다르므로 내 최대 심박수(top)에 대한 비율로만 본다. top 이 없으면 심박수를 무시한다
// 여유 82% 이하 → 주의 89%부터(승부, 재촉, 더 뛰자는 권유를 멈춤) → 쉬기 93%가 20초, 또는 97%가 8초 이어질 때. 91% 아래로 내려오면 쉬기가 풀린다
// 쉬기 상태에서도 속도가 떨어지지 않고 4분을 버티면 이 사람에게는 유지할 수 있는 강도로 보고, 그날은 쉬기 기준을 2%씩 최대 97%까지 올린다
const HEART = { roomy: .82, high: .89, rest: .93, top: .97, free: .02, warm: 120, keep: 240 };
class Heart {
  constructor(top) { this.top = top; this.up = this.held = 0; this.from = 0; this.over = this.way = 0; this.high = this.hot = this.roomy = false; this.ring = []; this.peak = 0; this.n = 0; }
  step(t, dt, beat, hill, speed = 0) { // speed: 최근 평균 속도
    if (!this.top || !beat || t < HEART.warm) { this.high = this.hot = this.roomy = false; this.over = this.way = 0; return; } // 처음 2분은 몸이 풀리는 중이고 손목 심박계도 자주 틀린다
    const late = Math.min(.02, Math.max(0, t - 2400) / 1200 * .01), r = beat / (this.learned() || this.top) - late; // 오래 달리면 같은 속도에서도 심박수가 조금씩 오르므로 40분 뒤부터 최대 2%까지 봐준다
    const rest = HEART.rest + this.up; this.over = r >= rest ? this.over + dt : 0; this.way = r >= HEART.top + this.up / 2 ? this.way + dt : 0;
    this.high = r >= HEART.high; this.roomy = r <= HEART.roomy; this.hot = this.hot ? r >= rest - HEART.free : this.over >= (hill ? 40 : 20) || this.way >= 8; // 오르막에서는 잠깐 오르는 것이 자연스러워 두 배 기다린다
    if (this.hot) { this.from ||= speed; this.held = speed > 0 && speed >= this.from * .97 ? this.held + dt : 0; if (!this.held) this.from = speed; } else this.held = this.from = 0;
    if (this.held > HEART.keep && this.up < .04) { this.up += .02; this.held = this.from = this.over = this.way = 0; this.hot = false; }
    this.n += dt; if (this.n >= 1) { this.n = 0; this.ring.push(beat); if (this.ring.length > 60) { this.ring.shift(); this.peak = Math.max(this.peak, Math.min(...this.ring)); } } // 1분 내내 넘긴 심박수
  }
  // 정한 최대 심박수보다 높은 값이 1분 넘게 이어졌으면 새 최대 심박수. 한 번에 10까지만 올린다
  learned() { return this.top && this.peak > this.top ? Math.min(this.peak, this.top + 10, 220) : null; }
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

// 봐주지 않는 상대에게 30m 넘게 뒤처졌을 때. 거리는 50m 단위로만 말하고, 좁혀지면 바로 알려 준다
class Behind {
  constructor() { this.on = false; this.out = this.band = this.lift = this.base = this.tips = this.drifts = this.km = 0; this.v = null; this.wait = 0; this.last = this.distAt = this.tipAt = this.closeAt = -1e9; this.due = false; this.told = -1; }
  // 발소리가 들리는 거리. 10m 좁힐 때마다(lift) 멀리서도 한 단계 또렷해지고, 10m 안에서는 실제 거리와 같다
  heard(gap) { return gap > 10 ? 10 + (gap - 10) / (1 + .6 * this.lift) : Math.abs(gap); }
  // 말하는 순간의 거리에 맞는 문장 번호. 0 이 50m
  near(gap) { return Math.min(20, Math.max(1, Math.round(gap / 50))) - 1; }
  // 멈췄거나 걷거나 신호가 끊긴 동안. 다시 달리면 거리가 자리를 잡은 뒤에 이어 간다
  hold() { this.wait = 10; }
  // v 상대 속도, left 남은 거리, hot 심박수가 높음(재촉하지 않는다), busy 지금은 말할 때가 아님
  step(t, dt, { gap, v, speed, mine, left, hot, hill, busy, told }) { // told: 1km 말에 거리를 붙여 말하므로 따로 말하지 않는다
    this.v = this.v === null ? speed : this.v + (speed - this.v) * (1 - Math.exp(-dt / 15));
    const km = Math.floor(mine / 1000), whole = km > this.km, near = this.near(gap), dist = [['dist', near]]; this.km = Math.max(km, this.km);
    if (this.wait) { this.wait = Math.max(0, this.wait - dt); if (!this.wait && this.on) { const b = Math.floor(gap / 50); this.due = b > this.band; this.band = b; this.base = gap; this.peak = Math.max(gap, this.peak); this.lift = 0; } return null; }
    if (!this.on) {
      if (gap < 10) this.lift = 0; // 다 따라잡을 때까지는 또렷하게 둔다
      this.out = gap > 32 ? this.out + dt : 0; if (this.out < 3) return null;
      this.on = true; this.peak = this.base = gap; this.band = this.tips = this.drifts = 0; this.tipAt = -1e9; this.due = false;
    }
    if (gap < 29) { this.on = false; this.out = 0; return this.peak > 36 && !busy ? { say: 'seen' } : null; }
    this.peak = Math.max(this.peak, gap); let closer = false;
    if (gap <= this.base - 10) { this.base = gap; this.lift = Math.min(4, this.lift + 1); closer = true; }
    else if (gap > this.base + (this.lift ? 10 : 0)) { this.base = gap; this.lift = Math.max(0, this.lift - 1); }
    const up = gap >= 50 * (this.band + 1), down = this.band > 0 && gap < 50 * this.band - 1; if (up || down) this.band = down ? Math.floor((gap + 1) / 50) : Math.floor(gap / 50);
    const call = m => m <= 300 || m <= 1000 && m % 100 === 0; if (up) { this.due = call(50 * this.band); this.less = false; } if (down) { this.due = false; this.less = call(50 * this.band + 50); } // less: 좁혀진 거리를 아직 말하지 못함. 다른 말과 겹쳤으면 조금 뒤에 한다
    const say = x => { this.last = t; return x; }, sure = gap >= 98 && gap < 1025, news = near !== this.told || t - this.distAt > 150, tell = x => { this.due = false; this.distAt = t; this.told = near; return say(x); }; // 100m 넘게 벌어지면 50m 마다, 300m 넘으면 100m 마다 빠짐없이 알려 준다. 경계에서 오락가락할 때 같은 거리를 되풀이하지 않는다
    if (busy) return null;
    if (this.less && sure && !news) { this.less = false; return null; } if (this.less && t - this.last > 8) { this.less = false; this.closeAt = t; return tell({ say: 'closer', then: dist, sure }); }
    if (closer && t - this.closeAt > 45 && t - this.last > 12) { this.closeAt = t; return say({ say: 'closer' }); }
    if (this.due && gap >= 98 && !news) this.due = false;
    if ((this.due || whole && !told && gap > 100 && t - this.distAt > 60) && t - this.last > 12) return tell({ say: 'dist', pick: near, sure });
    if (hot || hill || gap > 100 || this.lift || t - this.last < 15 || t - this.tipAt < 240) return null;
    const min = Math.round(gap / (v * .03) / 60); // 목표보다 3% 빠르게 뛰면 따라잡는 데 걸리는 시간(분)
    if (min <= 10 && this.tips < 2 && this.v > v * .9 && (left === null || left > min * 66 * v)) { this.tips++; this.tipAt = t; return say({ say: 'tip', pick: Math.max(3, min) - 3 }); }
    if (this.drifts < 2) { this.drifts++; this.tipAt = t; return say({ say: 'drift' }); } return null;
  }
}

// 말수. [한 번 달릴 때 최대 횟수, 다시 말하기까지 초]. 앞뒤 위치는 발소리로 알 수 있으니 말하지 않는다. 없는 것은 늘 말한다
const TALK = { side: [0], behind: [0], close: [0], back: [0], far: [0], ten: [0], top: [0], chunk: [0], rest: [0], steady: [0], pass: [1], caught: [1], chase: [1], early: [1], tough: [1], hill: [1], again: [1], stop: [1], walk: [1], up: [1], pull: [1], easy: [1], bonus: [1], tip: [1], drift: [1], seen: [2, 600], wait: [2, 600], heart: [3, 480], dist: [4, 150], closer: [3, 240], lost: [2, 600], found: [1] };
const CHAT = /^(pass|caught|chase|tough|hill|again|stop|walk|up|easy|pull|wait|tip|drift)$/; // 급하지 않은 말. 다른 말을 한 지 2분이 지나야 한다

// 달리는 중의 상황을 가린다: run 달리기, walk 걷기, stop 멈춤, lost 신호 끊김
// 다음 사람. 봐주지 않는 친구가 멀어지면 다른 러너가 오른쪽 뒤에서 와서 앞지르고, 조금 앞에서 자기 속도로 달린다.
// 내가 친구를 멀리 따돌렸을 때도 혼자 달리지 않게 온다. 이 사람도 봐주지 않는다. 놓치면 가 버리고, 한참 뒤에 그때의 내 속도에 맞는 다른 사람이 온다
const NEXT = { far: 28, ahead: 25, farFor: 15, soon: 120, from: 14, faster: .6, lead: 4.5, lost: 15, drop: 9, near: 16, rest: 70, brief: 90, calm: 60, hail: 5, out: .8, still: .3, in: 2.5 };
class Next {
  constructor() { this.on = this.body = false; this.level = 1; this.gap = 0; this.d = this.v = this.pace = this.far = this.rest = this.away = this.at = this.hush = this.met = this.call = this.sec = 0; this.phase = ''; this.need = NEXT.farFor; }
  get effort() { return this.phase === 'come' ? .5 : .35; }
  leave() { this.on = false; this.call = 0; this.rest = NEXT.rest; this.far = 0; }
  // friend: 친구까지의 거리, fv: 친구의 속도, avg: 지금 내 속도, own: 최근 1분 반의 평균 속도(멈추거나 걸은 때는 뺀다), able: 새로 와도 되는 때, ok: 계속 있어도 되는 때
  step(dt, { mine, speed, avg, own = avg, friend, fv, able, ok }) {
    const g = this.d - mine;
    if (!this.on) {
      if (this.body) this.d += this.v * dt; // 소리가 잦아드는 동안에도 그대로 달린다
      this.rest = Math.max(0, this.rest - dt); const up = friend > 0 ? avg - fv : fv - avg, soon = up > 0 && (Math.abs(friend) - NEXT.near) / up < NEXT.soon; // 곧 친구와 다시 만날 때는 오지 않는다
      this.far = able && (friend > NEXT.far || friend < -NEXT.ahead) && !soon ? this.far + dt : 0;
      if (this.far > this.need && !this.rest && !this.body) { this.on = true; this.met++; this.phase = 'come'; this.at = this.away = 0; this.d = mine - NEXT.from; this.gap = -NEXT.from; this.v = avg; this.sec = Math.max(190, Math.min(630, Math.floor((1000 / own + 3) / 10) * 10)); this.pace = 1000 / this.sec; this.said = false; } // 말로 알려 주므로 10초 단위의 페이스로 달린다. 나보다 3초 느리거나 7초까지 빠르다
    } else {
      this.at += dt; let to = this.pace;
      if (this.phase === 'come') { to = Math.min(speed + NEXT.faster, this.pace * 1.3); if (g > -NEXT.hail && !this.said) { this.said = true; this.call = this.sec; } if (g > NEXT.lead) this.phase = 'run'; else if (this.at > 75) this.leave(); }
      this.v += (to - this.v) * (1 - Math.exp(-dt / 2)); this.d += this.v * dt;
      this.away = this.phase === 'run' && (g > NEXT.lost || g < -NEXT.drop) ? this.away + dt : 0; if (this.away > 6 || !ok || Math.abs(friend) < NEXT.near) { this.need = Math.abs(friend) < NEXT.near && this.at < NEXT.brief ? NEXT.calm : NEXT.farFor; this.leave(); } // 친구가 금방 돌아왔다면 속도가 출렁이는 중이다. 다음에는 더 오래 지켜본 뒤에 온다
    }
    this.gap += (this.d - mine - this.gap) * (1 - Math.exp(-Math.min(dt, 5) * .9)); this.fade(dt);
  }
  // 가까이에서 들리는 사람을 바꾼다. 앞사람 소리를 줄이고, 조용할 때 자리를 옮기고, 새 사람 소리를 키운다
  fade(dt) {
    if (this.on !== this.body) { this.level = Math.max(0, this.level - dt / NEXT.out); if (!this.level) { this.body = this.on; this.hush = NEXT.still; } }
    else if (this.hush > 0) this.hush -= dt; else this.level = Math.min(1, this.level + dt / NEXT.in);
  }
}

class Buddy {
  // duel: Duel 설정, past: 함께 뛸 저장된 기록, who: 'me' 지난번의 나 | 'rv' 친한 친구, intro: 처음에 할 말들, back: 오랜만에 달림, night: 밤, praise: 완주 뒤 할 칭찬을 고르는 함수
  constructor({ goal, soft = true, top = null, metres = 0, duel = {}, past = null, who = 'me', intro = [], back = false, night = false, praise = null, time = 0, least = 0, build = 0, reps = null, cadence = 180, first = 'start', zone = null }) { // top: 최대 심박수(null 이면 심박수 무시), time: 시간으로 정했을 때(초), least: 이만큼만 뛰어도 성공인 거리(m), build: 빌드업 { slow 시작 페이스, every 간격 }, reps: 인터벌 설정, cadence: 친구가 뛸 때 1분 동안의 걸음 수, first: 출발할 때 하는 첫마디, zone: 존2 설정 { lo, hi, time }
    this.end = goal; this.build = past || !metres ? 0 : build; if (this.build) goal = buildPace(goal, build, metres, 0); if (past) reps = null; this.reps = reps && new Reps(reps); if (reps) { metres = time = least = 0; duel = { on: false, final: false }; }
    this.zone = zone && new Zone(zone); if (zone) { metres = time = least = 0; duel = { on: false, final: false }; soft = true; }
    this.time = time; this.least = least; this.open = !metres;
    this.past = past; this.who = who; this.intro = intro.slice(); this.metres = metres; this.praise = praise; this.duel = new Duel(past ? { on: false, final: false } : duel); this.log = new Log(); if (past) { goal = past.s / past.d * 1000; soft = false; }
    this.stopAt = this.lostAt = -1e9; this.firm = 0; this.speeds = []; this.km = 0; this.halfSaid = this.tired = false; this.chunks = 0; this.asked = null; this.flip = false; this.doneAt = 0; this.extra = 0;
    this.friend = new Friend(goal, soft); this.talker = new Talker(metres); this.heart = new Heart(top); this.ups = 0; this.pulse = new Pulse(); this.hill = new Slope(); this.behind = new Behind(); this.used = {}; this.spoke = -1e9; this.effort = 0; this.push = this.closing = 0; this.gapWas = null; this.next = new Next();
    this.set = soft || !!this.reps; this.late = this.zero = 0; this.line = metres > 0 && !past; this.waits = false; this.own = []; this.broke = -1e9; // set: 친구가 출발했음, late 와 zero: 출발한 시각과 자리, line: 친구가 결승선에서 멈춤, waits: 거기서 기다리는 중
    this.mode = 'run'; this.first = first; this.gap = SIDE; this.queue = null; this.said = {}; this.ran = false; this.slowFor = this.fastFor = this.stillFor = this.modeFor = this.dark = this.off = 0; this.climb = 0; this.pace = this.cad = cadence; this.beat = null;
    this.walkAt = Math.min(1.9, 1000 / goal * .62); if (night) this.talker.calm = 2;
    if (back && soft) this.friend.goal = Math.min(COACH.max, Math.ceil((goal + 20) / 10) * 10); // 오랜만이면 느리게 시작하고, 편해 보이면 원래 목표로 돌아간다
  }
  tell(t, say, every, extra) { if (!this.friend.soft && (say === 'stop' || say === 'walk')) return; if (t - (this.said[say] ?? -1e9) < every) return; this.said[say] = t; this.queue = { say, at: t, ...extra }; }
  // 거리를 정하지 않고 달리다가 마무리하기로 했을 때. 여기서부터 500m 가 마지막 구간이 된다
  wrap(mine) { if (this.metres) return false; this.metres = this.talker.goal = mine + 500; this.line = !this.past && this.friend.d < this.metres; this.wrapped = true; this.halfSaid = true; return true; }
  // "오늘 힘들어" 단추. 목표를 낮추고 승부와 권유를 모두 멈춘다
  ease(mine) {
    const f = this.friend; this.tired = true; this.build = 0; if (this.reps?.live) { this.reps.to('end', f.t, mine); this.eased = true; f.d = Math.max(mine - 2, Math.min(mine + 2, f.d)); f.was = mine; this.km = Math.floor(mine / 1000); } this.duel.off(); this.queue = null; if (this.past) { this.past = null; f.d = mine + 1; f.was = mine; } this.set = true; this.waits = this.line = false; f.soft = f.side = true; f.owe = 0; f.chase = 0;
    const own = f.long > 1 ? 1000 / f.long : f.goal; f.base = f.goal = Math.min(COACH.max, Math.ceil((Math.max(f.goal, Math.min(own, f.goal + 60)) + 30) / 10) * 10); f.lagging = false; f.go('rest');
    if (Math.abs(f.d - mine) > 25) { f.d = mine + 25 * Math.sign(f.d - mine); this.gap = f.d - mine; } // 멀리 있던 친구가 30초 안에 옆으로 온다
  }
  // 목표 전에 멈추려 할 때 한 번만 조금 더 권해도 되는지
  mayAsk(t, mine) { return this.asked === null && !this.tired && this.metres > 0 && mine >= 300 && (this.least || this.metres) - mine > 200 && this.mode === 'run' && !this.heart.high && t - this.talker.hotSaid > 300; }
  // 승부를 걸어도 되는 때인지. 무리하거나 위험할 수 있으면 걸지 않는다
  fit(t, g) { const f = this.friend; return this.mode === 'run' && !this.tired && t - this.lostAt > 120 && f.phase === 'cruise' && !f.lagging && !this.heart.hot && !this.heart.high && Math.abs(g) < .02 && !this.climb && t - this.stopAt > 300 && f.t - f.hardAt > 300 && f.long > 1.5; }
  tick(t, dt, o) {
    const s = this.think(t, dt, o), f = this.friend; this.tire(t, dt, o.mine);
    if (s?.say === 'start') s.say = this.first; if (!s) return null; const [most, wait] = TALK[s.say] || [], key = s.say === 'caught' ? 'pass' : s.say, u = this.used[key] ||= { n: 0, at: -1e9 };
    if (most !== undefined && (u.n >= most || t - u.at < (wait || 0) || CHAT.test(s.say) && t - this.spoke < 120)) { if (!s.sure) return null; const say = { say: 'dist', pick: s.pick ?? s.then[0][1] }; this.spoke = t; return say; } // 먼 거리는 말수를 아끼지 않는다
    u.n++; u.at = this.spoke = t; return s;
  }
  // 친구도 오르막과 후반에는 숨이 찬다. 0 편함 ~ 1 몹시 힘듦
  tire(t, dt, mine) {
    const part = this.metres > 0 && !this.wrapped ? mine / this.metres : this.time ? t / this.time : t / 3600, late = Math.max(0, Math.min(1, (part - .5) * 2)) * Math.min(1, t / 600) * .6;
    // 봐주지 않는 친구가 뒤에서 따라붙는 동안은 거친 숨을 이어 가고, 나란히 서면 가라앉는다
    if (this.zone) { this.effort = this.zone.effort; return; }
    if (this.reps && !this.eased) { this.effort += (this.reps.effort(t) - this.effort) * (1 - Math.exp(-Math.min(dt, 5) / 4)); return; }
    const back = -this.gap, d = Math.min(dt, 5); if (this.gapWas !== null && dt > 0) this.closing += (Math.max(-2, Math.min(2, (this.gap - this.gapWas) / dt)) - this.closing) * (1 - Math.exp(-d / 8)); this.gapWas = this.gap;
    if (this.friend.soft || back < 1.5 || this.mode !== 'run') this.push = 0;
    else if (this.closing > .04) { if (back > 4) this.push = Math.max(this.push, .75, Math.min(1, back / 10)); } // 4m 안쪽의 작은 흔들림으로는 시작하지 않는다
    else this.push *= Math.exp(-d / 20);
    const to = this.waits ? .2 : this.duel.racing ? 1 : this.duel.phase === 'final' ? .8 : this.mode === 'stop' ? .3 : Math.min(1, Math.max(late, this.push, Math.min(1, -this.gap / 10)) + (this.climb > 5 ? .5 : 0));
    this.effort += (to - this.effort) * (1 - Math.exp(-Math.min(dt, 5) / 8));
  }
  // t 달린 시간(초), dt 지난번 뒤로 흐른 시간(초). 돌려주는 값: 할 말 {say, pace} 또는 null
  think(t, dt, { // 휴대폰 시각이 뒤로 맞춰져도 dt 는 0 이상이어야 한다
    mine, speed, live = true, beat = null, cadence = null, height = null, blind = false }) { // blind: 내리막인지 알 수 없음
    if (this.zone) return this.carry(t, dt, { mine, speed, live, beat, cadence });
    if (this.reps?.live) return this.drill(t, dt, { mine, speed, live, beat, cadence });
    if (this.build) this.quicken();
    const f = this.friend, k = this.talker, over = k.end === 2, du = this.duel, left = this.metres ? this.metres - mine : null; if (!this.fin) this.log.add(t, mine); this.firm = Math.max(0, this.firm - dt); if (this.time && !this.metres && t >= this.time - 500 / Math.max(f.long || 0, 1.4) && !du.phase) this.wrap(mine); /* 정한 시간에 맞춰 끝나게 */ this.beat = this.pulse.add(beat, dt, cadence); this.heart.step(t, dt, this.beat, this.climb > 0, f.avg || speed); const hot = this.heart.hot; if (this.heart.up !== this.ups) { this.ups = this.heart.up; f.hots = 0; }
    const lost = !live || dt > 5;
    let my = mine; // 신호가 끊긴 동안은 달리던 속도로 계속 간다고 본 내 자리
    let now = null; // 승부 중에 바로 해야 하는 말
    if (lost && du.phase) { du.rest(t, 300); du.final = false; if (!f.soft) f.owe = f.d - this.plan; }
    if (lost) this.lostAt = t; // 신호가 고르지 않으면 승부를 걸지 않는다
    if (lost) { // 신호가 없거나 화면이 잠깐 멈췄다. 거리 차이를 그대로 두었다가 돌아오면 이어 간다
      if (!this.dark) { this.kept = f.d - mine; this.left = mine; this.pacing = this.mode === 'run' && this.set ? f.avg || speed : 0; } this.dark += dt; this.mode = 'lost'; if (!live && !f.soft) my = Math.max(mine, this.left + this.pacing * (this.dark + 2)); this.kept += (Math.max(-3, Math.min(3, this.kept)) - this.kept) * Math.min(1, dt / 15); if (!this.set) f.d = mine + SIDE; else if (this.past) f.d = this.zero + this.past.at(t - this.late); else if (f.soft) f.d = mine + this.kept; else f.hold(dt, mine, speed, false);
      if (this.dark > 12 && !live && this.ran) this.tell(t, 'lost', 180);
    } else {
      if (this.dark) { if (f.soft) f.d = mine + this.kept; f.was = mine; if (this.dark > 12 && this.said.lost > t - this.dark - 5) this.tell(t, 'found', 60); this.dark = 0; this.mode = 'run'; this.slowFor = this.stillFor = 0; }
      this.sense(t, dt, speed, cadence);
      if (!this.set && (speed > f.v * .85 && this.fastFor > 1 || this.fastFor > 60)) { this.set = true; this.late = t; this.zero = mine; f.was = mine; } // 내가 뛰기 시작하면 친구도 같이 출발한다. 준비하거나 걷거나 가볍게 몸을 푸는 동안은 곁에 있는다
      if (this.mode !== 'run') this.broke = t; else if (t - this.broke > 60 && t - this.late > 45 && !this.slowFor && t - (this.ownAt ?? -9) >= 5) { this.ownAt = t; this.own.push(f.avg || speed); if (this.own.length > 18) this.own.shift(); } // 최근 1분 반의 속도

      const g = this.hill.add(mine, height); f.slope = !f.soft ? 1 : g > .02 ? 1 / (1 + 3 * g) : g < -.02 ? 1 + Math.min(.05, -1.2 * g) : 1;
      this.climb = g > .04 ? this.climb + dt : g > .015 && this.climb > 10 ? this.climb + dt : 0;
      if (!this.climb && this.up > 40 && this.mode === 'run' && t - (this.said.hill ?? -1e9) < this.up + 30) this.tell(t, 'top', 120);
      this.up = this.climb; if (this.climb > 10 && this.mode === 'run' && t > 30) this.tell(t, 'hill', 300);
      if (this.climb > 40) this.log.climbed = true; if (this.climb > 10 && this.mode === 'walk') this.log.climbWalk = true;
      if (du.phase) {
        this.plan += f.v * dt;
        if (this.mode !== 'run' || this.slowFor > 3 || hot || this.climb > 10 || g < -.03) { now = du.phase === 'final' || hot ? null : 'skip'; if (du.phase === 'final' || du.phase === 'sprint') du.final = false; du.rest(t, 420); this.after(f); }
      }
      if (!this.set) { f.d = mine + SIDE; f.track(dt, mine, speed); }
      else if (this.past) { f.d = this.zero + this.past.at(t - this.late); f.was = mine; }
      else if (over) f.d += this.mode === 'stop' ? 0 : f.beside(speed, f.d - mine, 1) * dt; // 완주한 뒤에는 옆에서 같이 간다
      else if (du.phase) { now = du.step(t, dt, f, mine, speed, left); if (!du.phase) this.after(f); this.queue = null; }
      else if (this.mode !== 'run') f.hold(dt, mine, speed, this.mode === 'stop');
      else {
        const cue = f.step(dt, mine, speed, { hot, roomy: this.heart.roomy, late: k.end > 0 });
        if (cue) this.queue = { ...cue, at: t, lead: true };
        if (du.final && k.end === 1 && left > DUEL.sprint && left < 480 && this.fit(t, g) && (f.soft || Math.abs(this.gap) < 10)) { du.phase = 'final'; du.at = t; this.plan = f.d; }
        else if (du.on && t > du.next && !blind && !this.queue && t - k.last > 10 && (left === null || left > 1000) && !(this.time && this.time - t < 420) && Math.abs(this.gap) < 12 && this.fit(t, g)) { du.phase = 'ask'; du.at = t; this.plan = f.d; f.chase = 0; now = 'duel'; }
        this.even(t, dt, speed / f.slope, g); if (t > 25 && t < 240 && f.avg > 1000 / f.base * 1.1 && this.gap < -5) this.tell(t, 'early', 100);
      }
    }
    this.waits = this.line && !f.soft && !over && this.metres > 0 && f.d >= this.metres; // 친구가 먼저 들어가면 결승선에서 기다린다
    this.gap += ((this.waits ? this.metres : f.d) - my - this.gap) * (1 - Math.exp(-Math.min(dt, 5) * .9));
    this.cad = this.mode === 'stop' || !this.set && speed < .9 ? 0 : this.mode === 'walk' ? (cadence >= 80 && cadence <= 140 ? cadence : 112) : this.pace; // 친구는 정한 걸음 수로 뛴다
    if (!f.soft && (lost || this.mode !== 'run')) this.behind.hold();
    else if (this.waits) { // 기다리는 동안은 줄어드는 거리를 일일이 외치지 않는다. 100m 앞에서 한 번, 보일 때 한 번
      const g = this.gap, x = !this.near100 && g < 102 && g > 80 ? { say: 'dist', pick: 1, sure: true } : !this.near30 && g < 29 && g > 20 ? { say: 'seen' } : null;
      if (x) { if (x.sure) this.near100 = true; else this.near30 = true; this.queue = { ...x, at: t, keep: 10 }; } }
    else if (!f.soft && !over && t > 8) {
      const x = this.behind.step(t, dt, { gap: this.gap, v: f.v, speed, mine, left, told: this.open && !this.metres, hot: this.heart.high, hill: this.climb > 0 || this.waits, busy: this.slowFor > 2 || !!du.phase || !!this.queue && !/^(far|dist|tip|drift)$/.test(this.queue.say) });
      if (x) { k.want = ''; this.queue = { ...x, at: t, keep: 10 }; }
    } else if (f.soft) { this.behind.on = false; this.behind.lift = 0; }
    const able = !f.soft && !this.past && !over && (this.mode === 'run' || lost && this.pacing > 0) && !du.phase; this.next.step(Math.min(dt, 5), { mine: my, speed, avg: f.avg || speed, own: this.own.length > 5 || this.own.length && t - this.broke <= 60 ? this.own.reduce((a, b) => a + b, 0) / this.own.length : undefined, friend: this.gap, fv: f.v, ok: able, able: able && !lost && t > 60 && !hot && !this.heart.high && this.slowFor < 1 && (left === null || left > 300) });
    if (this.waits && !this.next.body) this.cad = 0; this.heard = this.behind.heard(this.gap); this.notes(t, mine, over);
    const say = k.next(t, { gap: this.gap, hot, speed, goalSpeed: f.v, metres: mine, soft: f.soft, away: this.behind.on, quiet: !!du.phase || this.mode !== 'run' || f.phase !== 'cruise' || !!this.queue });
    if (say) { if (say === 'heart' && this.mode === 'run') f.calm(); if (say === 'last' || say === 'done') this.queue = null; if (say === 'done') { this.doneAt = t; this.doneGap = f.d - mine; this.fin = { d: mine, s: t }; const end = du.finish(t, f, mine); if (this.waits) f.d = this.metres; return { say: end || say }; } return { say: say === 'pass' && (this.flip = !this.flip) ? 'caught' : say }; }
    if (now) { this.queue = null; k.last = t; return { say: now }; }
    if (over) return this.beyond(t, mine);
    const q = this.queue; if (!q) return null;
    if (t - k.last > 6 && !(q.lead && (this.mode !== 'run' || this.slowFor > 2))) { this.queue = null; // 이끄는 말은 달리고 있을 때만 한다
      if (q.say === 'dist') q.pick = this.behind.near(this.gap); if (q.then?.[0][0] === 'dist') q.then[0][1] = this.behind.near(this.gap); if (q.say === 'seen' && this.gap > 33) return null;
      k.last = t; return q; }
    if (!q.pace && t - q.at > (q.keep || 12)) this.queue = null; return null;
  }
  // 빌드업: 말없이 조금씩 빨라진다. 내가 지쳐서 이미 늦춰 준 목표는 그대로 둔다
  quicken() { const f = this.friend, to = buildPace(this.end, this.build, this.metres, f.d); if (to >= f.base) return; const same = f.goal <= f.base; f.base = to; if (same) f.goal = to; }
  // 인터벌. 출발할 때와 쉴 때만 말한다
  // 존2. 위치 신호가 없어도 심박수만으로 이어 간다. 러닝머신에서도 되도록 발걸음이 있으면 뛰는 것으로 본다
  carry(t, dt, { mine, speed, live, beat, cadence }) {
    const f = this.friend, z = this.zone; if (!this.fin) this.log.add(t, mine); this.beat = this.pulse.add(beat, dt, cadence); if (live && dt <= 5) { this.sense(t, dt, speed, cadence); f.track(dt, mine, speed); } this.queue = null; this.heart.step(t, dt, this.beat, false, f.avg || speed);
    const still = live && this.mode === 'stop' && !(cadence > 100), walk = live && this.mode === 'walk' && !(cadence > 138), s = z.step(t, dt, { beat: this.beat, avg: live ? f.avg ?? speed : z.ref, still, walk });
    this.gap = z.gap; f.d = mine + z.gap; this.cad = still ? 0 : walk ? 112 : this.pace; this.heard = Math.abs(z.gap); if (z.over && !this.fin) this.fin = { d: mine, s: t };
    if (!this.hello) { this.hello = true; return { say: 'start' }; } return s;
  }
  drill(t, dt, { mine, speed, live, beat, cadence }) {
    const f = this.friend, r = this.reps, k = this.talker, H = this.heart; this.log.add(t, mine); this.beat = this.pulse.add(beat, dt, cadence); H.step(t, dt, this.beat, false, f.avg || speed); let say = null;
    if (!live || dt > 5) { if (!this.dark) this.kept = f.d - mine; this.dark += dt; f.d = mine + this.kept; }
    else {
      if (this.dark) { f.d = mine + this.kept; f.was = mine; this.dark = 0; } this.sense(t, dt, speed, cadence); this.queue = null; f.track(dt, mine, speed); f.slope = 1;
      say = r.step(t, dt, f, mine, speed, { still: this.mode === 'stop', tired: H.high, soft: f.soft });
    }
    this.gap += (f.d - mine - this.gap) * (1 - Math.exp(-Math.min(dt, 5) * .9)); this.cad = r.phase === 'go' ? this.pace : this.mode === 'stop' ? 0 : this.mode === 'walk' ? 112 : this.pace; this.heard = Math.abs(this.gap);
    if (say) { if (!r.live) { k.goal = mine; k.end = 2; this.doneAt = t; } if (say === 'repend') this.doneGap = f.d - mine; k.last = t; return { say }; }
    if (!this.hello) { this.hello = true; k.last = t; return { say: 'start' }; }
    if (r.phase === 'warm' && r.warm >= 400 && this.intro.length && t > 16 && t - k.last > 6) { k.last = t; return this.intro.shift(); }
    if (H.way >= 8 && r.phase !== 'cue' && !(r.phase === 'go' && mine - r.from > r.dist - 60) && t - k.last > 8 && t - k.hotSaid > 240) { k.hotSaid = k.last = t; return { say: 'heart' }; } // 빠르게 뛰면 심박수가 높은 것이 당연하므로 최대에 가까울 때만 말한다
    return null;
  }
  after(f) { if (f.soft) { f.lagging = false; f.go('rest'); } else f.owe = f.d - this.plan; } // 승부 뒤에는 잠깐 숨을 고른다
  // 속도가 자꾸 출렁이면 발소리로 박자를 잡아 준다
  even(t, dt, v, g) {
    if (this.duel.next - t > 250 && this.duel.last || Math.abs(g) > .02) { this.speeds = []; return; } const a = this.speeds; if (!a.length || t - a.at(-1).t >= 5) a.push({ t, v }); while (a.length && t - a[0].t > 90) a.shift();
    if (t < 300 || a.length < 16 || t - this.stopAt < 120) return; const m = a.reduce((s, x) => s + x.v, 0) / a.length, sd = Math.sqrt(a.reduce((s, x) => s + (x.v - m) ** 2, 0) / a.length);
    if (sd > m * .1 && t - (this.said.steady ?? -1e9) > 600) { this.tell(t, 'steady', 600); this.firm = 60; }
  }
  // 처음 인사, 1km 마다의 말, 절반, 조금 더 권한 뒤의 칭찬
  notes(t, mine, over) {
    if (over) { this.queue = null; return; } if (this.duel.phase) return;
    if (this.intro.length && t > 16 && !this.queue && this.mode === 'run') this.queue = { ...this.intro.shift(), at: t, keep: 40 };
    if (this.asked !== null && this.asked >= 0 && mine - this.asked >= 200) { this.asked = -1; this.tell(t, 'did', 0, { keep: 30 }); }
    if (this.queue) return; // 다른 말이 기다리면 거리 이야기는 그다음에 한다
    const n = Math.floor(mine / 1000), whole = n > this.km; this.km = Math.max(n, this.km); if (this.mode !== 'run') return; const L = this.metres;
    if (this.past) { if (!whole) return; const s = this.past.time(mine - this.zero) - (t - this.late), a = Math.abs(s); if (a >= 10 && !(s < 0 && this.gap > 100)) this.queue = { say: (s > 0 ? 'ahead' : 'behind') + this.who, then: s > 0 ? [['fast', a >= 180 ? 7 : a >= 120 ? 6 : a >= 60 ? 5 : Math.floor(a / 10) - 1]] : null, at: t, keep: 40 }; return; }
    if (this.least && !this.leastSaid && mine >= this.least) { this.leastSaid = true; this.queue = { say: 'least', at: t, keep: 60 }; return; }
    if (this.time && !this.halfSaid && this.time >= 1200 && t >= this.time / 2) { this.halfSaid = true; this.tell(t, 'half', 1e9, { keep: 40 }); return; }
    if (this.open && !L && whole && n % 2 === 0 && n <= 21) { this.queue = { say: 'kms', pick: n - 1, then: this.behind.on && this.gap > 100 ? [['dist', 0]] : null, at: t, keep: 40 }; return; } // 스스로 판단할 수 있게 2km 마다 거리를 알려 준다
    if (this.open || L < 3000 || this.queue) return;
    if (!this.halfSaid && mine >= L / 2) { this.halfSaid = true; this.tell(t, 'half', 1e9, { keep: 40 }); }
    else if (whole && this.chunks < 3 && mine > L * .3 && mine < L * .85 && Math.abs(mine - L / 2) > 300 && L - mine > 900) { this.chunks++; this.tell(t, 'chunk', 0, { keep: 30 }); }
  }
  // 목표 거리를 넘긴 뒤
  beyond(t, mine) {
    const k = this.talker; if (this.praise && t - this.doneAt > 7) { const p = this.praise(); this.praise = null; if (p) { k.last = t; return { say: p }; } }
    if (!this.reps && this.mode === 'run' && t - k.last > 10 && mine - this.metres >= 150 + 1000 * this.extra) { this.extra++; k.last = t; return { say: 'bonus' }; } return null;
  }
  sense(t, dt, speed, cadence) {
    this.modeFor += dt; const walking = speed < this.walkAt || cadence > 60 && cadence < 138 && speed < this.walkAt * 1.2;
    this.stillFor = speed < .6 ? this.stillFor + dt : 0; this.slowFor = walking ? this.slowFor + dt : 0; this.fastFor = walking ? 0 : this.fastFor + dt;
    const to = m => { this.mode = m; this.modeFor = 0; };
    if (this.fastFor > 20) this.ran = true; // 뛰기 전 몸풀기 걷기에는 말을 걸지 않는다
    if (this.mode !== 'stop' && this.stillFor > 3) { this.rested = this.mode === 'walk' ? this.rested : 0; if (this.ran) { this.log.stops++; this.stopAt = t; } to('stop'); }
    else if (this.mode === 'stop' && speed > .9) to('walk');
    else if (this.mode === 'run' && this.slowFor > 7) { this.rested = 0; if (this.ran) { this.log.walks++; this.stopAt = t; } to('walk'); }
    else if (this.mode === 'walk' && this.fastFor > 4) { if (this.ran && this.rested > 20) { this.log.again = true; this.tell(t, 'again', 60); } to('run'); }
    if (this.mode !== 'run') this.rested += dt;
    if (this.ran && this.mode === 'stop' && this.modeFor > 8) this.tell(t, 'stop', 240);
    if (this.ran && this.mode === 'walk' && this.modeFor > 10 && this.rested < 40) this.tell(t, 'walk', 300);
  }
}
