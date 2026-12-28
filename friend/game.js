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

// 빌드업: 끝나는 페이스(goal)에서 거꾸로 1km 마다 step 초씩 느리게 시작한다. 처음이 너무 느리지 않게 1분까지만 늦춘다
const buildPace = (goal, step, metres, d) => Math.min(630, goal + Math.min(60, step * Math.max(0, Math.ceil((metres - d) / 1000 - 1e-9) - 1)));

// 인터벌. 빠르게 dist m, 천천히 rest m 를 n 번. 쉬는 동안에는 친구가 옆으로 돌아온다
const REPS = { cue: 2.2, last: 3.1, standing: .6, extra: 60, slowest: 2.2 };
class Reps {
  constructor({ n = 6, dist = 400, rest = 200, warm = 0 } = {}) { this.n = n; this.dist = dist; this.rest = rest; this.warm = warm; this.phase = 'warm'; this.at = this.from = 0; this.i = 0; this.done = []; }
  get live() { return this.phase !== 'end'; }
  get left() { return this.n - this.i; } // 지금 뛰는 것을 뺀 남은 횟수
  to(phase, t, mine) { this.phase = phase; this.at = t; this.from = mine; }
  // tired: 심박수가 아직 높음. 돌려주는 값은 할 말
  step(t, dt, f, mine, speed, { still = false, tired = false, soft = false } = {}) {
    const s = t - this.at, run = mine - this.from, gap = f.d - mine, go = () => { this.to('cue', t, mine); return this.left === 1 && this.n > 1 ? 'replast' : 'repgo'; };
    if (this.phase === 'go') {
      const goal = 1000 / f.goal, v = goal + (this.v0 - goal) * Math.exp(-s / 1.5); f.d += (soft && gap > 6 ? Math.min(v, speed) : v) * dt; // 같이 가기면 6m 넘게는 앞서가지 않는다
      if (run < this.dist && s < this.dist / goal * REPS.slowest) return null;
      this.done.push({ m: Math.round(run), s, gap }); if (this.i >= this.n) { this.to('end', t, mine); return 'repend'; } this.to('rest', t, mine); return 'represt';
    }
    // 앞이나 뒤로 벌어졌으면 다가와 옆에 선다
    f.d += Math.max(-3, speed + Math.max(-3.5, Math.min(2.5, (.7 - gap) * .3))) * (still && Math.abs(gap) < 2 ? 0 : dt);
    if (this.phase === 'warm') return t >= 8 && run >= this.warm ? go() : null;
    if (this.phase === 'rest') return (run >= this.rest && s >= 20 || s >= this.rest * REPS.standing) && !(tired && s < this.rest * REPS.standing + REPS.extra) ? go() : null;
    if (s >= (this.left === 1 && this.n > 1 ? REPS.last : REPS.cue) && !still) { this.to('go', t, mine); this.i++; this.v0 = Math.min(speed, 1000 / f.goal); f.d = Math.max(mine - .5, Math.min(mine + 1.5, f.d)); } // 신호를 듣고 나란히 출발한다. 서 있으면 움직일 때까지 기다린다
    return null;
  }
  // 친구가 힘든 정도. 빠르게 뛰는 동안 차오르고, 쉬면서 가라앉는다
  effort(t) { const s = t - this.at; return this.phase === 'go' ? Math.min(1, .5 + s / 60) : this.phase === 'rest' ? Math.max(0, .9 - s / 45) : this.phase === 'end' ? Math.max(0, .9 - s / 60) : 0; }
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
