// 위치 값을 받아 거리, 페이스, 가상 러너와의 차이를 계산한다. 화면과 분리해 두어 나중에 다른 앱으로 옮기기 쉽다.
const RUN = { maxAcc: 35, maxSpeed: 8, minMove: 8 }; // 버릴 정확도(m), 말이 안 되는 속도(m/s), 구간을 확정할 거리(m)

function metres(a, b) {
  const r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lon - a.lon) * r;
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dx / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

class Tracker {
  constructor(goalPace) { // 초/km
    this.goal = goalPace; this.fixed = 0; this.tail = 0; this.speed = 0; this.quick = 0; this.alt = null; // quick: 화면에 쓰는 speed 보다 빨리 따라가는 속도. 소리의 자리에 쓴다
    this.sped = false; this.flow = 0; this.flowOk = true; // sped: 이 휴대폰이 속도를 제대로 알려 준 적이 있음. flow: 마지막 확정 지점부터 속도로 잰 거리
    this.moved = 0; this.since = null; this.anchor = null; this.last = null; this.recent = [];
  }
  start(t) { this.since = t; }
  pause(t) {
    this.moved = this.elapsed(t); this.since = null;
    this.fixed += this.tail; this.tail = 0; this.anchor = null; this.total = null; this.last = null; this.recent = []; this.speed = this.quick = 0;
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
    if (p.speed > 1) this.sped = true;
    if (p.speed !== null && p.speed >= 0 && dt <= 3) this.flow += p.speed * dt; else this.flowOk = false;
    const leap = this.sped && this.flowOk && d > this.flow * 1.5 + 10; // 속도는 그대로인데 위치만 튀었다. 튄 만큼은 버리고 속도로 잰 거리만 더한다
    if (!leap && d > RUN.maxSpeed * sinceAnchor + p.acc * .5) return false; // 위치가 튄 값
    const est = leap ? this.flow : this.flowOk ? d * .25 + this.flow * .75 : d; // 위치만 이으면 흔들림만큼 길어지므로 속도로 잰 거리를 더 믿는다
    if (d >= Math.max(RUN.minMove, p.acc * .8)) { this.fixed += est; this.tail = 0; this.anchor = p; this.flow = 0; this.flowOk = true; } else this.tail = est;
    this.last = p;
    if (p.alt !== null) this.alt = this.alt === null ? p.alt : this.alt + (p.alt - this.alt) * .1;
    this.recent.push({ t: p.t, d: this.fixed + this.tail });
    while (this.recent.length > 2 && p.t - this.recent[0].t > 12000) this.recent.shift();
    const a = this.recent[0], byPos = Math.max(0, (this.fixed + this.tail - a.d) / Math.max(1, (p.t - a.t) / 1000));
    const v = p.speed !== null && p.speed >= 0 ? p.speed : byPos;
    this.speed += (v - this.speed) * (this.speed ? 1 - Math.exp(-dt / 4) : 1); this.quick += (v - this.quick) * (this.quick ? 1 - Math.exp(-dt / 1.6) : 1);
    return true;
  }
  // 시계가 보내는 속도로 거리를 쌓는다. total 은 시계가 직접 잰 누적 거리(m)로, 없으면 null
  watch(v, total, t) {
    if (this.since === null) return;
    const raw = this.last ? Math.max(0, (t - this.last.t) / 1000) : 0, dt = Math.min(5, raw); // 신호가 늦게 와도 누적 거리로 빠진 만큼 채운다
    const step = total !== null && this.total != null && total >= this.total && total - this.total < Math.max(60, 12 * raw) ? total - this.total : v * dt;
    this.fixed += this.tail + step; this.tail = 0; this.anchor = null; this.total = total;
    this.speed += (v - this.speed) * (this.speed ? 1 - Math.exp(-dt / 3) : 1); this.quick += (v - this.quick) * (this.quick ? 1 - Math.exp(-dt / .8) : 1); this.last = { t };
  }
  // 위치는 1초쯤마다 오므로 그 사이는 지금 속도로 최대 2초까지만 이어 준다
  distance(t) {
    const ahead = this.last && this.since !== null ? Math.min(2, Math.max(0, (t - this.last.t) / 1000)) * this.quick : 0;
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
