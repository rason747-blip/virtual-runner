// 실행: node test/tracker.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const { Tracker, Cadence, parseHeartRate } = new Function(fs.readFileSync(path.join(__dirname, '../tracker.js'), 'utf8') + ';return {Tracker, Cadence, parseHeartRate}')();
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
// 400 m 원형 트랙을 3 m/s로 25분 달리는 가짜 GPS. 거리 오차(%)를 돌려준다.
function run({ noise = 3, spike = false, lostAt = 0 }) {
  const t = new Tracker(330), R = 400 / (2 * Math.PI); let x = 0, ex = 0, ey = 0; t.start(0);
  for (let s = 0; s <= 1500; s++) {
    if (s) x += 3; ex = ex * .95 + n() * noise * .31; ey = ey * .95 + n() * noise * .31;
    if (lostAt && s > lostAt && s < lostAt + 30) continue;
    const px = R * Math.cos(x / R) + ex + (spike && s % 97 === 50 ? 120 : 0), py = R * Math.sin(x / R) + ey;
    t.fix({ lat: 37.5 + py / 111195, lon: 127 + px / (111195 * Math.cos(37.5 * Math.PI / 180)), acc: Math.max(5, noise * 1.5), speed: Math.max(0, 3 + n() * .15), alt: 10, t: s * 1000 });
  }
  return Math.abs(t.distance(1500000) / x - 1) * 100;
}
for (const [name, opt, max] of [['보통', {}, 1], ['흔들림', { noise: 8 }, 3], ['튐', { spike: true }, 1.5], ['30초 끊김', { lostAt: 700 }, 1.5]]) {
  const e = run(opt); console.log(name, e.toFixed(2) + '%'); assert(e < max, name);
}
const p = new Tracker(300); p.start(0); p.pause(60000); p.start(100000); assert.equal(p.elapsed(130000), 90);
const c = new Cadence(); for (let i = 0; i < 1200; i++) c.add(0, 9.8 + 7 * Math.sin(2 * Math.PI * 170 / 60 * i / 60), 1, i / 60 * 1000); assert(Math.abs(c.value(20000) - 170) <= 2);
assert.equal(parseHeartRate(new DataView(new Uint8Array([1, 151, 0]).buffer)), 151);
console.log('통과');
