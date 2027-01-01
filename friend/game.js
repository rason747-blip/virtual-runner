// 승부, 지난 기록과 달리기, 칭찬, 전적. 화면이나 소리와 분리해 두어 test/ 에서 시험한다.

// 짧은 승부. 내 지금 속도보다 조금 빠른 친구와 겨룬다. 이기면 다음엔 조금 어렵게, 지면 더 쉽게 바꿔 열 번에 여섯 번쯤 이기게 한다
const DUEL = { from: 600, every: 900, len: 60, sprint: 150, up: .008, down: .012, min: .01, max: .1 };
class Duel {
  constructor({ on = true, final = true, edge = .035, from = DUEL.from, rand = Math.random } = {}) { this.on = on; this.final = final; this.edge = edge; this.rand = rand; this.next = from + (from >= DUEL.from ? rand() * 180 : 0); this.phase = ''; this.won = this.lost = this.skips = 0; this.last = ''; }
  get racing() { return this.phase === 'race' || this.phase === 'sprint'; }
  off() { this.on = this.final = false; this.phase = ''; }
  rest(t, s) { this.phase = ''; this.next = t + s * (.8 + this.rand() * .5); }
  begin(phase, t, f, mine) { this.phase = phase; this.at = t; this.ref = f.long; this.flat = f.flat; this.ten = false; f.d = Math.max(mine - 1.5, Math.min(mine + 1.5, f.d)); } // 어깨를 나란히 하고 출발한다
  keen(t, f) { return t > this.at && (f.flat - this.flat) / (t - this.at) > this.ref * 1.01; } // 조금이라도 속도를 올렸으면 승부를 받아들인 것
  score(win) { this[win ? 'won' : 'lost']++; this.last = win ? 'w' : 'l'; this.edge = Math.max(DUEL.min, Math.min(DUEL.max, this.edge + (win ? DUEL.up : -DUEL.down))); }
  // 친구를 움직이고 할 말을 돌려준다. left: 남은 거리(목표가 없으면 null)
  step(t, dt, f, mine, speed, left) {
    const gap = f.d - mine; f.track(dt, mine, speed);
    if (this.phase === 'ask' || this.phase === 'final') f.d += f.beside(speed, gap, .5) * dt; else f.d += this.ref * (1 + this.edge) * f.slope * dt;
    if (this.phase === 'ask' && t - this.at > 5 && (Math.abs(gap) < 2.5 || t - this.at > 20)) { this.begin('race', t, f, mine); return 'go'; }
    if (this.phase === 'final' && left <= DUEL.sprint) { this.begin('sprint', t, f, mine); return 'sprint'; }
    if (this.phase !== 'race') return null;
    if ((t - this.at > 25 && !this.ten || t - this.at >= DUEL.len) && !this.keen(t, f)) { this.skips++; this.rest(t, 900); if (this.skips > 1) this.on = false; return 'skip'; } // 반응이 없으면 조르지 않는다
    if (t - this.at > DUEL.len - 11 && !this.ten) { this.ten = true; return 'ten'; }
    if (t - this.at >= DUEL.len) { const win = f.d < mine; this.score(win); this.rest(t, DUEL.every); return win ? 'win' : 'lose'; }
    return null;
  }
  // 결승선을 지났을 때. 마지막 승부가 있었으면 그 결과를 말한다
  finish(t, f, mine) { const race = this.phase === 'sprint' && this.keen(t, f); this.phase = ''; if (!race) return null; const win = f.d < mine; this.score(win); return win ? 'finwin' : 'finlose'; }
}

// 빌드업: 시작 페이스(slow)에서 끝나는 페이스(goal)까지 같은 폭으로 빨라진다. every 는 몇 km마다, 'third' 는 3등분. 짧은 자투리는 마지막 구간에 붙인다
const buildParts = (every, metres) => every === 'third' ? { n: 3, len: metres / 3 } : { n: Math.max(1, Math.round(metres / every / 1000)), len: every * 1000 };
// bend: -5 처음에 많이 빨라짐, 0 고르게, 5 뒤에서 많이 빨라짐
const buildAt = (goal, { slow, bend = 0 }, x) => slow - (slow - goal) * x ** (2 ** (bend / 5));
const buildPace = (goal, b, metres, d) => { const { n, len } = buildParts(b.every, metres), i = Math.min(n - 1, Math.max(0, Math.floor(d / len + 1e-9))); return n < 2 ? goal : Math.round(buildAt(goal, b, i / (n - 1))); };
const buildPlan = (goal, b, metres) => { const { n, len } = buildParts(b.every, metres), list = Array.from({ length: n }, (_, i) => buildPace(goal, b, metres, i * len)); const by = list.slice(1).map((_, i) => buildAt(goal, b, i / (n - 1)) - buildAt(goal, b, (i + 1) / (n - 1))); return { list, len, step: Math.max(0, ...by), time: list.reduce((s, p, i) => s + p * (i < n - 1 ? len : metres - len * i) / 1000, 0) }; };

// 인터벌. 빠르게 dist m 를 n 번 뛰고 사이에 쉰다. pause(초)가 있으면 시간으로, 없으면 rest m 로 쉰다. warm 몸풀기 m, cool 마무리 m. 쉬는 동안에는 친구가 옆으로 돌아온다
const REPS = { cue: 2.2, last: 3.1, standing: .6, extra: 60, slowest: 2.2 };
class Reps {
  constructor({ n = 6, dist = 400, rest = 200, pause = 0, warm = 0, cool = 0 } = {}) { this.pause = pause; this.cool = cool; this.n = n; this.dist = dist; this.rest = rest; this.warm = warm; this.phase = 'warm'; this.at = this.from = 0; this.i = 0; this.done = []; }
  get live() { return this.phase !== 'end'; }
  get left() { return this.n - this.i; } // 지금 뛰는 것을 뺀 남은 횟수
  to(phase, t, mine) { this.phase = phase; this.at = t; this.from = mine; }
  // tired: 심박수가 아직 높음. 돌려주는 값은 할 말
  step(t, dt, f, mine, speed, { still = false, tired = false, soft = false } = {}) {
    const s = t - this.at, run = mine - this.from, gap = f.d - mine, go = () => { this.to('cue', t, mine); return this.left === 1 && this.n > 1 ? 'replast' : 'repgo'; };
    if (this.phase === 'go') {
      const goal = 1000 / f.goal, v = goal + (this.v0 - goal) * Math.exp(-s / 1.5); f.d += (soft && gap > 6 ? Math.min(v, speed) : v) * dt; // 같이 가기면 6m 넘게는 앞서가지 않는다
      if (run < this.dist && s < this.dist / goal * REPS.slowest) return null;
      this.done.push({ m: Math.round(run), s, gap }); if (this.i >= this.n) { this.to(this.cool ? 'cool' : 'end', t, mine); return 'repend'; } this.to('rest', t, mine); return 'represt';
    }
    // 앞이나 뒤로 벌어졌으면 다가와 옆에 선다
    f.d += Math.max(-3, speed + Math.max(-3.5, Math.min(2.5, (.7 - gap) * .3))) * (still && Math.abs(gap) < 2 ? 0 : dt);
    if (this.phase === 'warm') return t >= 8 && run >= this.warm ? go() : null;
    if (this.phase === 'cool') { if (run < this.cool) return null; this.to('end', t, mine); return 'done'; }
    if (this.phase === 'rest') { const most = this.pause ? this.pause - REPS.cue : this.rest * REPS.standing; return (!this.pause && run >= this.rest && s >= 20 || s >= most) && !(tired && s < most + REPS.extra) ? go() : null; }
    if (s >= (this.left === 1 && this.n > 1 ? REPS.last : REPS.cue) && !still) { this.to('go', t, mine); this.i++; this.v0 = Math.min(speed, 1000 / f.goal); f.d = Math.max(mine - .5, Math.min(mine + 1.5, f.d)); } // 신호를 듣고 나란히 출발한다. 서 있으면 움직일 때까지 기다린다
    return null;
  }
  // 친구가 힘든 정도. 빠르게 뛰는 동안 차오르고, 쉬면서 가라앉는다
  effort(t) { const s = t - this.at; return this.phase === 'go' ? Math.min(1, .5 + s / 60) : this.phase === 'rest' ? Math.max(0, .9 - s / 45) : this.phase === 'end' || this.phase === 'cool' ? Math.max(0, .9 - s / 60) : 0; }
}

// 거리를 소리의 느낌으로 바꾼다. 말이나 효과음 없이 발소리와 숨소리만으로 느끼게 한다
//   warm 발맞춤: 옆에 붙어 있을수록 발소리가 깊고 따뜻해진다(4분에 걸쳐 차고, 떨어지면 15초쯤에 식는다)
//   calm 고요: 2분 반 동안 변화 없이 잘 맞으면 숨소리가 잦아든다. 150초 쉬고 60초 돌아오기를 되풀이하고, 무슨 일이 생기면 바로 살아난다
//   pass 추월: 앞뒤가 바뀔 때 귀 옆을 한 번에 스쳐 지나간다. at 은 소리로 들려줄 자리로, 실제와 많아야 3m 남짓 다르고 곧 같아진다
//   hunt 쫓는 맛: 앞선 친구와 거리가 줄고 있을 때 차오른다(14m 안). 제친 뒤에도 잠시 남아 친구가 등 뒤에서 버틴다
//   win 제치는 순간: 내가 앞지를 때만 바람이 앞에서 뒤로 귀를 스친다. 추월당할 때는 없다
const FEEL = { lead: .6, reach: 14, proud: 7, warm: 240, cool: 5, calm: 150, rest: 150, back: 60, sweep: 1.8, edge: .9, rear: 1.4, wide: 1.9, arc: 2.4, front: 3.4 };
class Feel {
  constructor() { this.warm = this.calm = this.pass = this.still = this.side = this.off = this.sweep = this.hunt = this.win = this.proud = 0; this.base = this.lag = null; this.at = 0; this.last = 99; this.was = null; }
  // 소리가 나기까지 걸리는 시간만큼 앞을 내다본 거리. d 는 상대가 달린 거리, v 는 내 속도
  ahead(dt, gap, d, v) {
    const r = this.was === null || dt <= 0 ? 0 : Math.max(-1.5, Math.min(1.5, (d - this.was) / dt - v)), x = Math.sign(r) * Math.max(0, Math.abs(r) - .2); this.was = d; // 나란히 뛸 때의 잔 흔들림에는 움직이지 않는다
    this.rate = (this.rate || 0) + (x - (this.rate || 0)) * (1 - Math.exp(-dt / .25)); return gap + Math.max(-.6, Math.min(.6, this.rate * FEEL.lead));
  }
  // fast: 미리 듣기에서 줄여 들려줄 때의 배속, busy: 승부처럼 숨소리가 있어야 하는 때
  step(dt, gap, { run = true, busy = false, fast = 1, raw = gap } = {}) {
    const s = Math.min(dt, 1), q = s * fast, near = run && Math.abs(gap) < 3; this.base ??= gap; this.last += q;
    this.warm = near ? Math.min(1, this.warm + q / FEEL.warm) : this.warm * Math.exp(-s / FEEL.cool); if (this.warm < .001) this.warm = 0;
    this.base += (gap - this.base) * (1 - Math.exp(-s / 30)); this.still = near && !busy && Math.abs(gap - this.base) < 1.5 ? this.still + q : 0;
    const quiet = this.still > FEEL.calm && (this.still - FEEL.calm) % (FEEL.rest + FEEL.back) < FEEL.rest ? 1 : 0; this.calm += (quiet - this.calm) * (1 - Math.exp(-(quiet ? q / 15 : s / 2)));
    // 앞(1)에서 뒤(-1)로, 또는 그 반대로 넘어갈 때. 옆자리에서 조금 흔들리는 것은 추월로 보지 않는다
    if (Math.abs(gap) > 2 && !this.sweep) this.side = Math.sign(gap);
    if (this.side && !this.sweep && gap * this.side < -.4) { if (run && Math.abs(gap) < 6 && this.last > 20) { this.sweep = .001; this.from = this.at; this.to = this.side < 0 ? FEEL.front : -FEEL.wide; this.last = 0; } this.side = 0; }
    if (this.sweep) {
      const ahead = this.to > 0; this.sweep = Math.min(1, this.sweep + s / (ahead ? FEEL.arc : FEEL.sweep)); const x = this.sweep, y = x * x * (3 - 2 * x), A = Math.asinh(this.from / .9);
      this.at = ahead ? .9 * Math.sinh(A + (Math.asinh(this.to / .9) - A) * (x + y) / 2) : this.from + (this.to - this.from) * y; // 나를 앞지를 때는 오른쪽 어깨에서 정면까지 고른 빠르기로 돌아 나간다
      this.pass = Math.sin(Math.PI * x); this.off = this.at - gap; if (x >= 1) this.sweep = this.pass = 0;
    } else {
      const E = this.side < 0 ? FEEL.rear : FEEL.edge, hold = this.side && this.last > 20 && gap * this.side < E ? this.side * E - gap : 0; // 넘어가기 전까지는 어깨 바로 앞이나 오른쪽 뒤에 둔다
      this.off += (hold - this.off) * (1 - Math.exp(-s / (Math.abs(hold) > Math.abs(this.off) ? .5 : this.to > 0 ? 10 : 6))); if (Math.abs(this.off) < .02) this.off = 0; this.at = gap + this.off;
    }
    gap = raw; // 거친 숨은 내다보지 않은 거리로 정한다. 나란히 뛸 때 헛나오지 않게
    this.lag ??= gap; this.behind = Math.max(gap, (this.behind ?? gap) + (gap - (this.behind ?? gap)) * (1 - Math.exp(-q / 60))); this.lag += (gap - this.lag) * (1 - Math.exp(-s / 5)); this.win = this.sweep && this.to < 0 ? this.pass : 0; this.proud = !run ? 0 : this.win ? 1 : this.proud * Math.exp(-s / FEEL.proud);
    const lim = x => Math.max(0, Math.min(1, x)), close = run && gap > 0 ? lim((FEEL.reach - gap) / 10) * lim((this.lag - gap) / .5) * lim((this.behind - 2) / 1.5) : 0, want = Math.max(close, gap < 0 || this.win ? this.proud : 0); // 0.1 m/s 로만 줄어도 다 느껴진다. 나란히 뛰다 흔들리는 것은 쫓는 것이 아니다
    this.hunt += (want - this.hunt) * (1 - Math.exp(-s / (want > this.hunt ? 1.1 : 3))); if (this.hunt < .001) this.hunt = 0;
    return this;
  }
}

// 저장해 둔 기록. p 는 100m 마다의 누적 시간(초)
class Past {
  constructor({ d, s, p }) { this.d = d; this.s = s; this.p = [0, ...p]; }
  time(m) { const i = Math.floor(m / 100), p = this.p, n = p.length - 1; return i >= n ? p[n] + (m - n * 100) * this.s / this.d : p[i] + (p[i + 1] - p[i]) * (m / 100 - i); }
  at(t) { const p = this.p, n = p.length - 1; if (t >= p[n]) return n * 100 + (t - p[n]) * this.d / this.s; let i = 0; while (p[i + 1] <= t) i++; return (i + (t - p[i]) / (p[i + 1] - p[i])) * 100; }
}

// 달린 내용. 실제로 있었던 일만 골라 칭찬한다
class Log {
  constructor() { this.p = []; this.stops = this.walks = 0; this.climbed = this.climbWalk = this.again = false; }
  add(t, mine) { const n = this.p.length, last = n ? this.p[n - 1] : 0, k = Math.floor(mine / 100) - n; for (let i = 1; i <= k; i++) this.p.push(Math.round((last + (t - last) * i / k) * 10) / 10); }
  facts({ d, s, best = 0, last = null }) {
    const p = [0, ...this.p], n = p.length - 1, h = n >> 1, o = [], seg = []; for (let i = 5; i <= n; i += 5) seg.push(p[i] - p[i - 5]);
    const m = seg.reduce((a, b) => a + b, 0) / seg.length, sd = Math.sqrt(seg.reduce((a, b) => a + (b - m) ** 2, 0) / seg.length);
    if (best && d > 1000 && d > best * 1.02) o.push('plong');
    if (last && d >= last.d * .8 && d > 1000 && s / d * 1000 < last.s / last.d * 1000 - 3) o.push('pfast');
    if (this.climbed && !this.climbWalk) o.push('pclimb');
    if (n >= 20 && p[n] - p[n - h] < p[h] * .98) o.push('pneg');
    if (seg.length >= 4 && sd < m * .03) o.push('psteady');
    if (d >= 3000 && !this.stops && !this.walks) o.push('pstop');
    if (this.again) o.push('pagain');
    return o.length ? o : ['pbase'];
  }
}

// 최근 기록과 오늘 컨디션으로 꼭 뛸 거리와 도전 거리를 정한다(km). 최근 가장 길게 뛴 거리보다 10% 넘게 늘리지 않는다
function feelPlan(runs, feel, now) {
  const a = runs.filter(r => now - r.at < 42 * 864e5 && r.d >= 500).slice(-5); if (a.length < 3) return null;
  const mean = a.reduce((s, r) => s + r.d, 0) / a.length / 1000, top = Math.max(...a.map(r => r.d)) / 1000, back = now - a.at(-1).at > 10 * 864e5 ? .7 : 1, [lo, hi] = { light: [.5, .75], normal: [.75, 1], long: [1, 1.15] }[feel] || [.75, 1];
  const half = x => Math.floor(x * 2 + 1e-6) / 2, dare = Math.max(1, half(Math.min(mean * hi, top * 1.1) * back + .1)), least = Math.max(.5, Math.min(half(mean * lo * back), dare - .5)); return { least, dare };
}

// 기록을 링크로 주고받는다. 100m 마다의 시간만 담고 위치는 담지 않는다
const Share = {
  pack({ n, d, s, p }) { let was = 0; const q = p.map(x => { const r = Math.round(x) - was; was += r; return r; }); return btoa(unescape(encodeURIComponent(JSON.stringify([String(n || '').slice(0, 12), Math.round(d), Math.round(s), q])))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  open(x) {
    try {
      const [n, d, s, q] = JSON.parse(decodeURIComponent(escape(atob(x.replace(/-/g, '+').replace(/_/g, '/'))))), ok = v => Number.isFinite(v) && v > 0; let t = 0;
      if (typeof n !== 'string' || !ok(d) || !ok(s) || !Array.isArray(q) || q.length < 5 || q.length > 1000 || !q.every(v => Number.isInteger(v) && v >= 12 && v < 3600) || Math.abs(q.length * 100 - d) > 200 || s < d / 9) return null;
      return { n: n.slice(0, 12), d, s, p: q.map(v => t += v) };
    } catch { return null; }
  },
};

// 목표와 실제로 달린 페이스가 많이 다를 때 권할 다음 목표. 오늘보다 조금 빠르게, 5초 단위로. 비슷하면 null
function nextGoal(goal, mine) { const to = Math.max(180, Math.min(630, Math.floor(mine / 5) * 5)); return Math.abs(mine - goal) > goal * .04 && Math.abs(to - goal) >= 10 ? to : null; }
