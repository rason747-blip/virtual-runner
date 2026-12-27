// 가상 러너로 친구의 판단을 시험한다. node test/friend.test.js [무작위 러너 수]
const fs = require('fs'), dir = __dirname + '/../friend/';
const { Tracker, Buddy } = new Function(['tracker.js', 'buddy.js'].map(f => fs.readFileSync(dir + f, 'utf8')).join('\n') + '\nreturn { Tracker, Buddy };')();
const pace = p => Math.floor(p / 60) + ':' + String(Math.round(p % 60)).padStart(2, '0');

// o: goal 목표, can 편하게 낼 수 있는 페이스, follow 친구를 따라가려는 정도 0~1, act(t) → {v 속도 배율, stop, walk, dark 신호 끊김, grade 경사, beat 심박 오류}
function run(o) {
  let seed = o.seed || 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, norm = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
  const goal = o.goal || 330, T = o.min * 60, max = o.max || 165, act = o.act || (() => ({})), tr = new Tracker(goal), b = new Buddy({ goal, soft: o.soft !== false, maxBeat: max, metres: o.metres || 0 });
  tr.start(0); let x = 0, h = 20, v = 0, hr = 90, nx = 0, ny = 0, habit = 1000 / (o.pace || o.can); const says = [], r = { far: 0, maxGap: -99, minGap: 99, downs: 0, ups: 0, lines: says }; let worst = 0, slowly = 0;
  for (let i = 0; i < T * 4; i++) {
    const t = i / 4, a = act(t), can = 1000 / o.can * (1 - (o.tire || 0) * t / T), g = a.grade || 0, hill = g > 0 ? 1 / (1 + 3.2 * g) : 1, f = b.friend;
    let want = Math.min(can * (f.phase === 'pull' ? 1.03 : 1), habit); if (o.follow && b.gap > -2 && b.gap < 12) want += (Math.min(can * (f.phase === 'pull' ? 1.03 : 1), f.v + b.gap * .05) - want) * o.follow;
    want *= hill * (a.v || 1); if (a.walk) want = 1.4; if (a.stop) want = 0; v += (want * (1 + (want ? norm() * .03 : 0)) - v) * .15; x += v * .25; h += v * .25 * g;
    slowly = v < 1.2 ? slowly + .25 : 0; const effort = v / hill / (1000 / o.can); hr += ((o.rest || 70) + 95 * Math.min(1.25, effort) - hr) * .25 / 35;
    if (!a.dark) {
      if (o.watch) { if (i % 9 === 8) tr.watch(v, x, t * 1000); }
      else if (i % 4 === 0) { nx = nx * .93 + norm() * 1.1; ny = ny * .93 + norm() * 1.1; tr.fix({ lat: 37.5 + (x + nx) / 111195, lon: 127 + ny / 88000, acc: 6 + rnd() * 4, speed: Math.max(0, v + norm() * .12 * (v > .2)), alt: h + Math.sin(t / 90) * 1.2 + norm() * .4, t: t * 1000 }); }
    }
    const now = t * 1000, beat = o.noBeat ? null : a.beat !== undefined ? a.beat : Math.round(hr), live = !!tr.last && now - tr.last.t < (o.watch ? 5000 : 4000);
    const s = b.tick(t, .25, { mine: tr.distance(now), speed: tr.speed, live, beat, cadence: o.cadence ? (v < .5 ? 0 : v < 1.9 ? 110 : 172) : null, height: o.watch ? null : tr.alt });
    if (s) { says.push({ t, ...s }); if (s.say === 'lower') r.downs++; if (s.say === 'raise' || s.say === 'orig') r.ups++; if (s.pace && !(s.pace >= 190 && s.pace <= 630 && s.pace % 10 === 0)) r.bad = '말할 수 없는 페이스 ' + s.pace; if (/lower|raise|pull/.test(s.say) && slowly > 8) r.bad = '멈추거나 걷는데 ' + s.say; }
    const gap = f.d - tr.distance(now); if (!Number.isFinite(gap)) { r.bad = '숫자 오류'; break; } if (f.goal < goal) r.bad = '처음보다 빠른 목표';
    r.maxGap = Math.max(r.maxGap, gap); r.minGap = Math.min(r.minGap, gap); worst = gap > 25 ? worst + .25 : 0; r.far = Math.max(r.far, worst);
  }
  r.goal = b.friend.goal; r.err = Math.abs(tr.distance(T * 1000) / x - 1); r.close = says.slice(1).some((s, i) => s.t - says[i].t < 4 && !/start|last|done/.test(s.say)); r.rate = says.length / o.min; r.has = k => says.some(s => s.say === k); r.count = k => says.filter(s => s.say === k).length;
  r.log = says.map(s => Math.round(s.t) + s.say + (s.pace ? pace(s.pace) : '')).join(' '); return r;
}

const between = (a, b) => t => t > a && t < b, hillAt = (a, b, g) => t => between(a, b)(t) ? { grade: g } : {};
const cases = [
  ['목표대로', { can: 325, pace: 330, min: 40 }, r => r.goal === 330 && !r.has('wait')],
  ['한계가 6:00', { can: 360, min: 40, follow: .7 }, r => r.goal >= 350 && r.goal <= 370 && r.maxGap < 30],
  ['끌면 따라오는 사람', { can: 326, pace: 350, follow: .9, min: 40 }, r => r.goal === 330],
  ['초반만 느림', { can: 325, pace: 330, min: 40, act: t => t < 800 ? { v: .9 } : {} }, r => r.goal === 330 && r.downs > 0 && r.has('orig')],
  ['후반에 지침', { can: 322, pace: 330, tire: .15, min: 60 }, r => r.goal > 330 && r.goal <= 390],
  ['목표보다 훨씬 빠름', { can: 280, min: 30 }, r => r.minGap > -30 && r.has('early') && !r.downs],
  ['초반 과속 뒤 지침', { can: 330, pace: 330, min: 30, act: t => t < 200 ? { v: 1.2 } : t < 700 ? { v: .92 } : {} }, r => r.has('early') && r.maxGap < 30],
  ['신호등 90초', { can: 328, pace: 330, min: 30, act: t => between(600, 690)(t) ? { stop: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20 && r.has('stop') && r.has('again') && !r.has('wait')],
  ['짧은 멈춤 10번', { can: 328, pace: 330, min: 40, act: t => t % 200 > 175 ? { stop: 1 } : {} }, r => r.goal === 330 && r.count('stop') <= 9],
  ['화장실 5분', { can: 328, pace: 330, min: 30, act: t => between(600, 900)(t) ? { stop: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20],
  ['몸풀기 걷기 3분', { can: 328, pace: 330, min: 30, act: t => t < 180 ? { walk: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20 && !r.has('walk')],
  ['뛰다 걷다 4분/1분', { can: 328, pace: 330, min: 40, act: t => t % 300 > 240 ? { walk: 1 } : {} }, r => r.goal === 330 && r.maxGap < 25 && r.has('walk') && r.has('again')],
  ['마지막엔 계속 걸음', { can: 330, pace: 330, min: 40, act: t => t > 1500 ? { walk: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20 && r.count('walk') <= 3],
  ['빠르게/느리게 1분씩', { can: 270, pace: 330, min: 30, act: t => ({ v: t % 120 < 60 ? 1.15 : .85 }) }, r => r.goal <= 340 && r.maxGap < 30 && r.minGap > -35],
  ['긴 오르막 6%', { can: 328, pace: 330, min: 30, act: hillAt(600, 840, .06) }, r => r.goal === 330 && r.has('hill') && r.has('top') && r.maxGap < 25],
  ['내리막 5%', { can: 328, pace: 330, min: 30, act: hillAt(600, 840, -.05) }, r => r.goal === 330 && !r.has('hill')],
  ['평지에서 오르막 오인', { can: 328, pace: 330, min: 60, seed: 99 }, r => !r.has('hill')],
  ['터널 60초', { can: 328, pace: 330, min: 30, act: t => between(600, 660)(t) ? { dark: 1 } : {} }, r => r.goal === 330 && r.has('lost') && r.has('found') && r.maxGap < 20 && r.minGap > -20],
  ['도심에서 자주 끊김', { can: 328, pace: 330, min: 40, act: t => t % 90 > 75 ? { dark: 1 } : {} }, r => r.goal === 330 && r.maxGap < 25],
  ['심박수 튐', { can: 328, pace: 330, min: 30, rest: 55, act: t => t % 120 < 12 ? { beat: 195 } : {} }, r => !r.has('heart') && r.goal === 330],
  ['심박수 끊김', { can: 328, pace: 330, min: 30, rest: 55, act: t => t > 600 ? { beat: null } : {} }, r => r.goal === 330 && !r.bad],
  ['심박수가 계속 높음', { can: 330, pace: 330, min: 40, rest: 90, max: 160 }, r => r.has('heart') && (r.has('lower') || r.has('easy')) && r.goal <= 390],
  ['시계 연동, 한계 6:00', { can: 360, min: 40, watch: 1 }, r => r.goal >= 350 && r.goal <= 370 && r.maxGap < 32],
  ['시계 연동, 신호등', { can: 328, pace: 330, min: 30, watch: 1, act: t => between(600, 690)(t) ? { stop: 1 } : {} }, r => r.goal === 330 && r.maxGap < 22],
  ['아주 느린 러너 8:30', { goal: 480, can: 510, min: 40 }, r => r.goal >= 490 && r.goal <= 530 && !r.has('walk')],
  ['아주 빠른 러너 3:30', { goal: 210, can: 208, pace: 210, min: 30 }, r => r.goal === 210],
  ['5km 완주', { can: 345, min: 32, metres: 5000 }, r => r.has('last') && r.has('done') && !r.lines.some((s, i) => i > r.lines.findIndex(x => x.say === 'done'))],
  ['봐주지 않기', { can: 360, min: 30, soft: false }, r => r.goal === 330 && r.maxGap > 200 && !r.has('wait') && !r.has('lower')],
];
let bad = 0;
for (const [name, o, ok] of cases) {
  const r = run(o), pass = ok(r) && !r.bad && !r.close && r.rate < 2; if (!pass) bad++;
  if (!pass || process.env.LOG) console.log(pass ? '통과' : '실패', name, `목표 ${pace(r.goal)}, 거리 ${r.minGap.toFixed(0)}~${r.maxGap.toFixed(0)}m, 분당 말 ${r.rate.toFixed(1)}`, r.bad || '', r.close ? '말이 겹침' : '', '\n   ', r.log);
}
console.log(`상황 ${cases.length}개 중 ${cases.length - bad}개 통과`);

// 무작위 러너: 능력, 습관, 멈춤, 걷기, 신호 끊김, 언덕, 심박 오류를 섞는다
const N = +process.argv[2] || 300, stat = { wrong: 0, able: 0, slow: 0, fit: 0, far: 0, talk: 0, swing: 0, gap: 0 }; let fails = [];
for (let n = 1; n <= N; n++) {
  let q = n * 7919; const u = () => (q = q * 16807 % 2147483647) / 2147483647, goal = 240 + Math.round(u() * 54) * 5, can = goal * (.93 + u() * .24), ev = [];
  for (let t = 200; t < 2400; t += 150 + u() * 500) ev.push({ t, len: 15 + u() * 80, k: ['stop', 'walk', 'dark', 'grade', 'beat', 'v'][Math.floor(u() * 6)], g: .03 + u() * .05, v: .85 + u() * .3 });
  const act = t => { const e = ev.find(e => t > e.t && t < e.t + e.len); return !e ? {} : e.k === 'grade' ? { grade: e.g } : e.k === 'beat' ? { beat: u() < .5 ? null : 200 } : e.k === 'v' ? { v: e.v } : { [e.k]: 1 }; };
  const r = run({ seed: n, goal, can, pace: Math.max(can, goal * (.98 + u() * .06)), follow: u(), tire: u() * .05, watch: u() < .4, cadence: u() < .5, noBeat: u() < .3, rest: 60, min: 40, act });
  if (process.env.WHO && r.maxGap > 40) console.log(n, r.maxGap.toFixed(0), pace(goal), pace(can), r.log);
  const why = r.bad || (r.far > 90 ? `25m 밖에 ${r.far.toFixed(0)}초` : r.close ? '말이 겹침' : r.rate > 2 ? '말이 많음' : r.downs + r.ups > 8 ? '목표가 자꾸 바뀜' : ''); if (why) fails.push([n, why, pace(goal), pace(can), r.log]);
  stat.gap = Math.max(stat.gap, r.maxGap); stat.talk += r.rate / N; stat.swing = Math.max(stat.swing, r.downs + r.ups); if (can < goal * .97) { stat.able++; if (r.goal > goal + 10) stat.wrong++; } if (can > goal * 1.06) { stat.slow++; if (Math.abs(r.goal - can) <= 25) stat.fit++; }
}
console.log(`무작위 ${N}명 중 문제 ${fails.length}명, 최대 거리 ${stat.gap.toFixed(0)}m, 분당 말 ${stat.talk.toFixed(1)}번, 목표 변경 최대 ${stat.swing}번`);
console.log(`여유 있는 사람을 잘못 낮춤 ${stat.wrong}/${stat.able}, 느린 사람의 목표가 실력 ±25초 안 ${stat.fit}/${stat.slow}`);
for (const f of fails.slice(0, 4)) console.log('  ', ...f); const pass = !bad && !fails.length && stat.wrong <= stat.able * .05; console.log(pass ? '통과' : '실패'); process.exit(pass ? 0 : 1);
