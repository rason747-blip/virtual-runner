// 위치 값을 받아 거리, 페이스, 가상 러너와의 차이를 계산한다. 화면과 분리해 두어 나중에 다른 앱으로 옮기기 쉽다.
const RUN = { maxAcc: 35, maxSpeed: 8, minMove: 8 }; // 버릴 정확도(m), 말이 안 되는 속도(m/s), 구간을 확정할 거리(m)

function metres(a, b) {
  const r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lon - a.lon) * r;
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dx / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

class Tracker {
  constructor(goalPace) { // 초/km
    this.goal = goalPace; this.fixed = 0; this.tail = 0; this.speed = 0; this.alt = null;
    this.flow = 0; this.flowOk = true; // 마지막 확정 지점부터 속도로 잰 거리
    this.moved = 0; this.since = null; this.anchor = null; this.last = null; this.recent = [];
  }
  start(t) { this.since = t; }
  pause(t) {
    this.moved = this.elapsed(t); this.since = null;
    this.fixed += this.tail; this.tail = 0; this.anchor = null; this.total = null; this.last = null; this.recent = []; this.speed = 0;
  }
  elapsed(t) { return this.moved + (this.since === null ? 0 : (t - this.since) / 1000); }

  // p: {lat, lon, acc, speed|null, alt|null, t(ms)} → 받아들였으면 true
  fix(p) {
    if (this.since === null || p.acc > RUN.maxAcc) return false;
    this.total = null;
    if (!this.anchor) { this.flow = 0; this.flowOk = true; this.fixed += this.tail; this.tail = 0; this.anchor = this.last = p; this.recent = [{ t: p.t, d: this.fixed }]; return true; }
    const dt = (p.t - this.last.t) / 1000;
    if (dt <= 0) return false;
    const d = metres(this.anchor, p), sinceAnchor = (p.t - this.anchor.t) / 1000;
    if (d > RUN.maxSpeed * sinceAnchor + p.acc * .5) return false; // 위치가 튄 값
    if (p.speed !== null && p.speed >= 0 && dt <= 3) this.flow += p.speed * dt; else this.flowOk = false;
    const est = this.flowOk ? d * .25 + this.flow * .75 : d; // 위치만 이으면 흔들림만큼 길어지므로 속도로 잰 거리를 더 믿는다
    if (d >= Math.max(RUN.minMove, p.acc * .8)) { this.fixed += est; this.tail = 0; this.anchor = p; this.flow = 0; this.flowOk = true; } else this.tail = est;
    this.last = p;
    if (p.alt !== null) this.alt = this.alt === null ? p.alt : this.alt + (p.alt - this.alt) * .1;
    this.recent.push({ t: p.t, d: this.fixed + this.tail });
    while (this.recent.length > 2 && p.t - this.recent[0].t > 12000) this.recent.shift();
    const a = this.recent[0], byPos = Math.max(0, (this.fixed + this.tail - a.d) / Math.max(1, (p.t - a.t) / 1000));
    const v = p.speed !== null && p.speed >= 0 ? p.speed : byPos;
    this.speed += (v - this.speed) * (this.speed ? 1 - Math.exp(-dt / 4) : 1);
    return true;
  }
  // 시계가 보내는 속도로 거리를 쌓는다. total 은 시계가 직접 잰 누적 거리(m)로, 없으면 null
  watch(v, total, t) {
    if (this.since === null) return;
    const raw = this.last ? Math.max(0, (t - this.last.t) / 1000) : 0, dt = Math.min(5, raw); // 신호가 늦게 와도 누적 거리로 빠진 만큼 채운다
    const step = total !== null && this.total != null && total >= this.total && total - this.total < Math.max(60, 12 * raw) ? total - this.total : v * dt;
    this.fixed += this.tail + step; this.tail = 0; this.anchor = null; this.total = total;
    this.speed += (v - this.speed) * (this.speed ? 1 - Math.exp(-dt / 3) : 1); this.last = { t };
  }
  // 위치는 1초쯤마다 오므로 그 사이는 지금 속도로 최대 2초까지만 이어 준다
  distance(t) {
    const ahead = this.last && this.since !== null ? Math.min(2, Math.max(0, (t - this.last.t) / 1000)) * this.speed : 0;
    return this.fixed + this.tail + ahead;
  }
  gap(t) { return this.elapsed(t) * 1000 / this.goal - this.distance(t); } // +면 러너가 앞
  pace() { return this.speed > .6 ? 1000 / this.speed : null; }
  average(t) { const d = this.distance(t); return d > 50 ? this.elapsed(t) / d * 1000 : null; }
}

// 가속도 크기의 봉우리를 세어 분당 걸음 수를 구한다
class Cadence {
  constructor() { this.mean = 9.8; this.steps = []; this.up = false; }
  add(x, y, z, t) {
    const m = Math.hypot(x, y, z); this.mean += (m - this.mean) * .05; const v = m - this.mean;
    if (!this.up && v > 2.5 && (!this.steps.length || t - this.steps.at(-1) > 240)) { this.up = true; this.steps.push(t); if (this.steps.length > 13) this.steps.shift(); }
    else if (v < .5) this.up = false;
  }
  value(t) {
    const s = this.steps; if (s.length < 6 || t - s.at(-1) > 2000) return null;
    return Math.round(60000 * (s.length - 1) / (s.at(-1) - s[0]));
  }
}

function parseHeartRate(view) { return view.getUint8(0) & 1 ? view.getUint16(1, true) : view.getUint8(1); }

// 블루투스 러닝 센서 값 (Running Speed and Cadence Measurement)
function parseRunning(v) {
  const f = v.getUint8(0); let i = 4; const speed = v.getUint16(1, true) / 256; let cadence = v.getUint8(3);
  if (cadence > 0 && cadence < 120 && speed > 1.8) cadence *= 2; // 한쪽 발만 세어 보내는 기기
  if (f & 1) i += 2;
  return { speed, cadence, total: f & 2 ? v.getUint32(i, true) / 10 : null };
}

// 가상 친구. 목표 페이스로 뛰되, 내가 많이 처지면 조금 기다리고 너무 앞서면 조금 따라온다
class Friend {
  constructor(goalPace) { this.v = 1000 / goalPace; this.d = 0; this.ease = 0; }
  step(dt, mine) {
    const gap = this.d - mine; let k = gap > 20 ? .9 : gap > 12 ? .96 : gap < -12 ? 1.05 : 1;
    if (this.ease > 0) { this.ease -= dt; k = Math.min(k, .93); }
    this.d += this.v * k * dt; return this.d - mine;
  }
}

// 상황을 보고 할 말을 고른다. 말은 최소 12초 간격, 중요한 말만 예외
class Talker {
  constructor(maxBeat, goalMetres) { this.max = maxBeat; this.goal = goalMetres; this.last = -99; this.zone = ''; this.zoneAt = 0; this.hot = 0; this.slow = 0; this.hotSaid = -999; this.slowSaid = -999; this.end = 0; this.want = ''; this.wantAt = 0; }
  zoneOf(g) { // 경계에서 왔다 갔다 하지 않게, 지금 구역은 조금 넓게 본다
    const h = z => this.zone === z ? 1 : 0;
    return g > 15 - 2 * h('far') ? 'far' : g > 4.5 + h('close') ? 'mid' : g > 1.5 + h('side') ? 'close' : g >= -1.5 - h('side') ? 'side' : 'behind';
  }
  next(t, { gap, beat, speed, goalSpeed, metres }) {
    const say = (k, force) => { if (force || t - this.last > 12) { this.last = t; this.want = ''; return k; } return null; };
    if (t < 8) { this.zone = this.zoneOf(gap); this.zoneAt = t; if (this.last < 0) return say('start', true); return null; }
    if (this.goal) {
      if (this.end < 2 && metres >= this.goal) { this.end = 2; return say('done', true); }
      if (this.end < 1 && this.goal > 800 && metres >= this.goal - 500) { this.end = 1; return say('last', true); }
      if (this.end === 2) return null;
    }
    this.hot = beat !== null && beat > this.max ? this.hot || t : 0;
    if (this.hot && t - this.hot > 8 && t - this.hotSaid > 90) { const k = say('heart', t - this.last > 5); if (k) { this.hotSaid = t; return k; } }
    this.slow = speed < goalSpeed * .82 ? this.slow || t : 0;
    if (this.slow && t - this.slow > 20 && t - this.slowSaid > 150) { const k = say('tough'); if (k) { this.slowSaid = t; return k; } }
    const z = this.zoneOf(gap), was = this.zone;
    if (z !== was) {
      this.zone = z; this.zoneAt = t; this.wantAt = t;
      this.want = z === 'behind' ? 'pass' : was === 'behind' && (z === 'close' || z === 'mid') ? 'back' : z === 'far' ? 'far' : z === 'close' && (was === 'mid' || was === 'far') ? 'close' : '';
    }
    if (this.want && t - this.wantAt > 25) this.want = ''; // 늦은 말은 버린다
    if (this.want && t - this.wantAt > 2) return say(this.want);
    if (t - this.zoneAt > 25 && t - this.last > 75) return say(z === 'behind' ? 'behind' : z === 'far' ? 'far' : 'side');
    return null;
  }
}
