// 가상 러너로 친구의 판단을 시험한다. node test/friend.test.js [무작위 러너 수]
const fs = require('fs'), dir = __dirname + '/../friend/';
const { Tracker, Heart, Buddy, Past, Log, Share, Duel, feelPlan, Feel, buildPlan, nextGoal } = new Function(['tracker.js', 'game.js', 'buddy.js'].map(f => fs.readFileSync(dir + f, 'utf8')).join('\n') + '\nreturn { Tracker, Heart, Buddy, Past, Log, Share, Duel, feelPlan, Feel, buildPlan, nextGoal };')();
const pace = p => Math.floor(p / 60) + ':' + String(Math.round(p % 60)).padStart(2, '0');

// o: goal 목표, can 편하게 낼 수 있는 페이스, follow 친구를 따라가려는 정도 0~1, act(t) → {v 속도 배율, stop, walk, dark 신호 끊김, grade 경사, beat 심박 오류}
function run(o) {
  let seed = o.seed || 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, norm = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
  const goal = o.goal || 330, T = o.min * 60, max = o.max || 165, act = o.act || (() => ({})), tr = new Tracker(goal), b = new Buddy({ goal, soft: o.soft !== false, top: o.off ? null : o.max ? Math.round(max / .93) : 189, // 가상 러너의 실제 최대 심박수
     metres: o.metres || 0, ...o.opt, duel: { on: !!o.duel, final: !!o.duel, rand: rnd, ...o.opt?.duel } });
  tr.start(0); let x = 0, h = 20, v = 0, hr = 90, nx = 0, ny = 0, habit = 1000 / (o.pace || o.can); const says = [], r = { far: 0, maxGap: -99, minGap: 99, downs: 0, ups: 0, lines: says, starts: [] }; let was2 = ''; let worst = 0, slowly = 0, push = 0, was = '', risk = 0; const du = b.duel;
  for (let i = 0; i < T * 4; i++) {
    const t = i / 4, a = act(t), can = 1000 / o.can * (1 - (o.tire || 0) * t / T), g = a.grade || 0, hill = g > 0 ? 1 / (1 + 3.2 * g) : 1, f = b.friend;
    let want = Math.min(can * (f.phase === 'pull' ? 1.03 : 1), habit); if (o.follow && b.gap > -2 && b.gap < 12) want += (Math.min(can * (f.phase === 'pull' ? 1.03 : 1), f.v + b.gap * .05) - want) * o.follow;
    if (du.phase !== was) { if (du.racing) push = o.fight === undefined ? 0 : o.fight + norm() * .03; was = du.phase; r.duels = (r.duels || 0) + (du.phase === 'race'); if (du.phase === 'ask' && risk > 40) r.bad = '위험할 때 승부를 걺'; } risk = !o.off && hr > max || a.walk || a.stop || Math.abs(g) > .035 ? risk + .25 : 0; if (du.racing) want *= 1 + push; if (o.wrap && t === o.wrap) r.wrapAt = b.wrap(tr.distance(t * 1000)) && tr.distance(t * 1000); if (o.tap && t === o.tap) b.ease(tr.distance(t * 1000)); if (o.quit && t === o.quit) { r.may = b.mayAsk(t, tr.distance(t * 1000)); if (r.may) b.asked = tr.distance(t * 1000); }
    if (b.reps?.live) want = b.reps.phase === 'go' ? can : o.stand && b.reps.phase === 'rest' ? 0 : o.stand && b.reps.phase === 'cue' ? (t - b.reps.at > 4 ? can : 0) : o.jog || 2.3;
    want *= hill * (a.v || 1); if (a.walk) want = 1.4; if (a.stop) want = 0; v += (want * (1 + (want ? norm() * .03 : 0)) - v) * .15; x += v * .25; h += v * .25 * g;
    slowly = v < 1.2 ? slowly + .25 : 0; const effort = v / hill / (1000 / o.can); hr += ((o.rest || 70) + 95 * Math.min(1.25, effort) - hr) * .25 / 35;
    if (!a.dark) {
      if (o.watch) { if (i % 9 === 8) tr.watch(v, x, t * 1000); }
      else if (i % 4 === 0) { nx = nx * .93 + norm() * 1.1; ny = ny * .93 + norm() * 1.1; tr.fix({ lat: 37.5 + (x + nx) / 111195, lon: 127 + ny / 88000, acc: 6 + rnd() * 4, speed: Math.max(0, v + norm() * .12 * (v > .2)), alt: h + Math.sin(t / 90) * 1.2 + norm() * .4, t: t * 1000 }); }
    }
    const now = t * 1000, beat = o.noBeat ? null : a.beat !== undefined ? a.beat : Math.round(hr), live = !!tr.last && now - tr.last.t < (o.watch ? 5000 : 4000);
    const s = b.tick(t, .25, { mine: tr.distance(now), speed: tr.speed, live, beat, cadence: o.cadence ? (v < .5 ? 0 : v < 1.9 ? 110 : 172) : null, height: o.watch ? null : tr.alt });
    if (s) { const near = b.gap, d = s.say === 'dist' ? s.pick : s.then?.[0][0] === 'dist' ? s.then[0][1] : null; if (d !== null && Math.abs(Math.min(near, 1000) - (d + 1) * 50) > 32) r.bad = `틀린 거리 ${near.toFixed(0)}m ${(d + 1) * 50}`; if (s.say === 'seen' && (near > 33 || near < 5)) r.bad = '틀린 보인다 ' + near.toFixed(0);
      says.push({ t, ...s }); if (s.say === 'lower') r.downs++; if (s.say === 'raise' || s.say === 'orig') r.ups++; if (s.pace && !(s.pace >= 190 && s.pace <= 630 && s.pace % 10 === 0)) r.bad = '말할 수 없는 페이스 ' + s.pace; if (/lower|raise|pull/.test(s.say) && slowly > 8) r.bad = '멈추거나 걷는데 ' + s.say; }
    if (b.reps) { if (b.reps.phase === 'go' && was2 !== 'go') r.starts.push(f.d - tr.distance(now)); was2 = b.reps.phase; }
    const gap = f.d - tr.distance(now); if (!Number.isFinite(gap)) { r.bad = '숫자 오류'; break; } if (f.goal < goal && !b.past && !b.build) r.bad = '처음보다 빠른 목표';
    r.maxGap = Math.max(r.maxGap, gap); r.minGap = Math.min(r.minGap, gap); worst = gap > 25 ? worst + .25 : 0; r.far = Math.max(r.far, worst);
  }
  r.goal = b.friend.goal; r.err = Math.abs(tr.distance(T * 1000) / x - 1); r.close = says.slice(1).some((s, i) => s.t - says[i].t < 4 && !/start|last|done|fin|go|ten|win|lose|skip|sprint|heart/.test(s.say)); r.rate = says.length / o.min; r.has = k => says.some(s => s.say === k); r.count = k => says.filter(s => s.say === k).length;
  r.picks = k => says.filter(s => s.say === k).map(s => s.pick); r.far100 = says.filter(s => s.say === 'dist' && s.pick > 2).length;
  r.reps = b.reps?.done || []; r.rp = b.reps; r.b = b; r.won = du.won; r.lost = du.lost; r.edge = du.edge; r.facts = b.log.facts({ d: tr.distance(T * 1000), s: T, best: o.best, last: o.last }); r.p = b.log.p; r.log = says.map(s => Math.round(s.t) + s.say + (s.pace ? pace(s.pace) : '')).join(' '); return r;
}

// 100m 부터 가장 멀어진 곳까지 50m 마다(300m 부터는 100m 마다) 하나도 빠뜨리지 않고 말했나
const calls = r => { const want = []; for (let m = 100; m < r.maxGap - 20 && m <= 1000; m += m < 300 ? 50 : 100) want.push(m / 50 - 1); const got = r.lines.map(x => x.say === 'dist' ? x.pick : -1); return want.length > 0 && want.every(x => got.includes(x)); };
const between = (a, b) => t => t > a && t < b, hillAt = (a, b, g) => t => between(a, b)(t) ? { grade: g } : {};
const even = (d, s) => new Past({ d, s, p: Array.from({ length: d / 100 }, (x, i) => (i + 1) * s * 100 / d) });
const cases = [
  ['목표대로', { can: 325, pace: 330, min: 40 }, r => r.goal === 330 && !r.has('wait')],
  ['한계가 6:00', { can: 360, min: 40, follow: .7 }, r => r.goal >= 350 && r.goal <= 370 && r.maxGap < 30],
  ['끌면 따라오는 사람', { can: 326, pace: 350, follow: .9, min: 40 }, r => r.goal === 330],
  ['초반만 느림', { can: 325, pace: 330, min: 40, act: t => t < 800 ? { v: .9 } : {} }, r => r.goal === 330 && r.downs > 0 && r.has('orig')],
  ['후반에 지침', { can: 322, pace: 330, tire: .15, min: 60 }, r => r.goal > 330 && r.goal <= 390],
  ['목표보다 훨씬 빠름', { can: 280, min: 30 }, r => r.minGap > -30 && r.has('early') && !r.downs],
  ['초반 과속 뒤 지침', { can: 330, pace: 330, min: 30, act: t => t < 200 ? { v: 1.2 } : t < 700 ? { v: .92 } : {} }, r => r.has('early') && r.maxGap < 30],
  ['신호등 90초', { can: 328, pace: 330, min: 30, act: t => between(600, 690)(t) ? { stop: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20 && r.has('stop') && !r.has('wait')],
  ['짧은 멈춤 10번', { can: 328, pace: 330, min: 40, act: t => t % 200 > 175 ? { stop: 1 } : {} }, r => r.goal === 330 && r.count('stop') <= 9],
  ['화장실 5분', { can: 328, pace: 330, min: 30, act: t => between(600, 900)(t) ? { stop: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20],
  ['몸풀기 걷기 3분', { can: 328, pace: 330, min: 30, act: t => t < 180 ? { walk: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20 && !r.has('walk')],
  ['뛰다 걷다 4분/1분', { can: 328, pace: 330, min: 40, act: t => t % 300 > 240 ? { walk: 1 } : {} }, r => r.goal === 330 && r.maxGap < 25 && r.has('walk') && r.has('again')],
  ['마지막엔 계속 걸음', { can: 330, pace: 330, min: 40, act: t => t > 1500 ? { walk: 1 } : {} }, r => r.goal === 330 && r.maxGap < 20 && r.count('walk') <= 3],
  ['빠르게/느리게 1분씩', { can: 270, pace: 330, min: 30, act: t => ({ v: t % 120 < 60 ? 1.15 : .85 }) }, r => r.goal <= 340 && r.maxGap < 30 && r.minGap > -35],
  ['긴 오르막 6%', { can: 328, pace: 330, min: 30, act: hillAt(600, 840, .06) }, r => r.goal === 330 && r.has('hill') && r.maxGap < 25],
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
  ['5km 완주', { can: 345, min: 32, metres: 5000 }, r => r.has('last') && r.has('done') && r.lines.slice(r.lines.findIndex(x => x.say === 'done') + 1).every(x => x.say === 'bonus')],
  ['봐주지 않기', { can: 360, min: 30, soft: false }, r => r.goal === 330 && r.maxGap > 200 && !r.has('wait') && !r.has('lower')],
  ['깜짝 승부', { can: 300, pace: 330, min: 50, duel: 1, fight: .04 }, r => r.duels >= 3 && r.won + r.lost >= 3 && r.goal === 330 && r.maxGap < 30],
  ['승부에 반응하지 않음', { can: 328, rest: 50, pace: 330, min: 60, duel: 1 }, r => r.duels <= 3 && !r.won && r.count('skip') >= 1],
  ['승부 끄기', { can: 300, pace: 330, min: 50 }, r => !r.has('duel')],
  ['시작 10분 전에는 승부 없음', { can: 300, pace: 330, min: 30, duel: 1, fight: .04 }, r => r.lines.every(s => s.say !== 'duel' || s.t > 600)],
  ['심박수가 높으면 승부 없음', { can: 330, pace: 330, min: 40, rest: 90, max: 160, duel: 1, fight: .05 }, r => !r.has('duel')],
  ['승부 중 신호등', { can: 300, pace: 330, min: 40, duel: 1, fight: .04, act: t => t % 700 > 640 ? { stop: 1 } : {} }, r => r.maxGap < 25],
  ['내리막에서 승부 없음', { can: 300, pace: 330, min: 40, duel: 1, fight: .04, act: hillAt(500, 2400, -.05) }, r => !r.lines.some(s => s.say === 'duel' && s.t > 620)],
  ['마지막 승부', { can: 300, pace: 330, min: 30, metres: 5000, duel: 1, fight: .06 }, r => r.has('sprint') && (r.has('finwin') || r.has('finlose')) && !r.has('done')],
  ['봐주지 않기에서도 제자리로', { can: 300, pace: 330, follow: 1, min: 50, duel: 1, fight: .04, soft: false }, r => r.duels >= 1 && !r.has('stop')],
  ['추월하면 다시 쫓아옴', { can: 300, pace: 318, min: 30 }, r => r.has('chase') && r.count('chase') < 8 && r.minGap > -20],
  ['오늘 힘들어', { can: 335, pace: 335, min: 40, tap: 900, duel: 1, act: t => t > 900 ? { v: .85 } : {} }, r => r.goal >= 360 && r.goal <= 400 && r.maxGap < 25 && !r.lines.some(s => s.t > 900 && /duel|orig|raise|chase/.test(s.say))],
  ['오늘 힘들어, 봐주지 않기', { can: 335, pace: 335, min: 40, tap: 900, soft: false, act: t => t > 900 ? { v: .85 } : {} }, r => r.goal >= 360 && r.goal <= 400],
  ['멈추려 할 때 권하기', { can: 328, pace: 330, min: 30, metres: 5000, rest: 50, quit: 1200 }, r => r.may && r.has('did')],
  ['심박수가 높으면 권하지 않음', { can: 330, pace: 330, min: 30, rest: 95, max: 158, metres: 5000, quit: 1200 }, r => !r.may],
  ['오랜만에 달림', { can: 318, pace: 330, min: 40, opt: { back: true } }, r => r.goal === 330 && r.lines.some(s => /raise|orig/.test(s.say))],
  ['들쭉날쭉', { can: 300, pace: 330, min: 30, act: t => ({ v: t % 40 < 20 ? 1.17 : .83 }) }, r => r.goal === 330 && r.lines.length <= 5],
  ['고르게 뛰면 박자 말 없음', { can: 328, pace: 330, min: 40 }, r => !r.has('steady')],
  ['10km 절반만 알림', { can: 328, pace: 330, min: 50, metres: 10000 }, r => r.count('half') === 1 && !r.has('chunk')],
  ['지난번의 나보다 빠름', { can: 320, pace: 325, min: 30, metres: 5000, opt: { past: even(5000, 1700) } }, r => r.has('aheadme') && !r.has('wait') && !r.has('duel')],
  ['친한 친구보다 느림', { can: 350, pace: 350, min: 30, opt: { past: even(5000, 1600), who: 'rv' } }, r => r.has('behindrv') && r.maxGap > 100],
  ['거리 없이 달리기', { can: 328, pace: 330, min: 40, rest: 50 }, r => r.count('kms') === 3 && !r.has('last') && !r.has('done') && !r.has('half') && !r.has('chunk')],
  ['달리다가 마무리', { can: 300, pace: 330, min: 40, wrap: 1500, duel: 1, fight: .06 }, r => { const e = r.lines.find(s => /fin|done/.test(s.say)); return r.has('last') && r.has('sprint') && e && Math.abs(e.t - 1500 - 160) < 25 && r.has('bonus'); }],
  ['봐주지 않기, 멀어지면 50m 단위로', { can: 352, pace: 352, rest: 50, min: 30, soft: false }, r => r.picks('dist').slice(0, 2).join() === '0,1' && calls(r) && (r.has('tip') || r.has('drift')) && !r.has('seen')],
  ['봐주지 않기, 멀리서 50m마다 외침', { can: 390, pace: 390, rest: 50, min: 30, soft: false }, r => r.maxGap > 600 && calls(r)],
  ['봐주지 않기, 멀어졌다 좁혀짐', { can: 280, pace: 330, min: 36, soft: false, act: t => ({ v: t < 700 ? .7 : 1.12 }) }, r => { const d = r.lines.map(x => x.say === 'dist' ? x.pick : x.then?.[0][0] === 'dist' ? x.then[0][1] : -1).filter(x => x > 0), top = Math.max(...d); return top >= 3 && d.indexOf(top) < d.length - 1 && d.slice(d.indexOf(top)).every((x, i, A) => !i || A[i - 1] === x || A[i - 1] - x === 1 || A[i - 1] > 6 && A[i - 1] - x <= 2); }],
  ['봐주지 않기, 따라잡음', { can: 300, pace: 330, min: 30, soft: false, act: t => ({ v: t < 400 ? .84 : t < 1100 ? 1.1 : 1 }) }, r => r.has('closer') && r.count('seen') === 1 && r.has('dist')],
  ['봐주지 않기, 심박수가 높으면 재촉 없음', { can: 350, pace: 350, min: 30, rest: 95, max: 158, soft: false }, r => !r.has('tip') && !r.has('drift') && r.has('dist')],
  ['심박수가 높은 채로 잘 버티는 사람', { can: 330, pace: 330, min: 40, rest: 75, max: 165 }, r => r.has('heart') && r.goal <= 340 && r.count('heart') <= 5],
  ['심박수 무시', { can: 330, pace: 330, min: 40, rest: 95, max: 150, off: true, duel: 1, fight: .05 }, r => !r.has('heart') && r.has('duel')],
  ['심박수 무시, 봐주지 않기', { can: 350, pace: 350, min: 30, rest: 95, max: 150, off: true, soft: false }, r => !r.has('heart') && (r.has('tip') || r.has('drift'))],
  ['잠깐 높은 심박수에는 말하지 않음', { can: 330, pace: 330, min: 20, act: t => t % 300 > 280 ? { beat: 168 } : { beat: 150 } }, r => !r.has('heart')],
  ['발걸음을 심박수로 읽음', { can: 330, pace: 330, min: 12, cadence: true, act: t => ({ beat: t > 400 && t < 500 ? 172 : 140 }) }, r => !r.has('heart')],
  ['봐주지 않기, 거의 붙어 달림', { can: 328, pace: 330, min: 30, follow: .8, soft: false }, r => !r.has('dist') && !r.has('tip') && !r.has('drift') && !r.has('seen')],
  ['봐주지 않기, 3분 멈춤', { can: 328, pace: 330, min: 30, soft: false, act: t => t > 600 && t < 780 ? { stop: 1 } : {} }, r => r.lines.some(s => s.say === 'dist' && s.t < 815) && !r.lines.some(s => s.t > 610 && s.t < 780 && /dist|tip|drift|closer|seen/.test(s.say))],
  ['말수: 5km 잘 맞춤', { can: 325, pace: 330, follow: .7, min: 30, metres: 5000, duel: 1, fight: .04, soft: false }, r => r.lines.length <= 13],
  ['말수: 5km 느림', { can: 345, min: 30, metres: 5000, duel: 1, fight: .04, soft: false }, r => r.lines.length <= 14],
  ['말수: 자유 잘 맞춤, 승부 없음', { can: 325, pace: 330, follow: .7, min: 30, soft: false }, r => r.lines.length <= 5],
  ['같이 가기에는 없음', { can: 360, pace: 360, min: 30 }, r => !['dist', 'tip', 'drift', 'closer', 'seen'].some(k => r.has(k))],
  ['빌드업 5km, 끝까지 따라감', { can: 320, pace: 330, follow: .95, min: 32, metres: 5000, soft: false, opt: { build: { slow: 370, every: 1 } } }, r => r.goal === 330 && r.b.friend.base === 330 && r.maxGap < 25 && r.has('done') && r.lines.length <= 9],
  ['빌드업 5km, 뒤로 갈수록 못 버팀', { can: 350, pace: 390, follow: .9, min: 32, metres: 5000, soft: false, opt: { build: { slow: 390, every: 1 } } }, r => r.goal === 330 && r.maxGap > 35],
  ['빌드업, 같이 가기', { can: 350, pace: 350, follow: .7, min: 32, metres: 5000, opt: { build: { slow: 390, every: 1 } } }, r => r.goal >= 330 && r.maxGap < 35],
  ['빌드업 12km', { can: 320, pace: 390, follow: .95, min: 70, metres: 12000, soft: false, opt: { build: { slow: 370, every: 1 } } }, r => r.goal === 330 && r.maxGap < 30],
  ['빌드업 10km, 2km마다', { can: 320, pace: 390, follow: .95, min: 62, metres: 10000, soft: false, opt: { build: { slow: 390, every: 2 } } }, r => r.goal === 330 && r.maxGap < 30],
  ['빌드업 5km, 3등분', { can: 320, pace: 370, follow: .95, min: 32, metres: 5000, soft: false, opt: { build: { slow: 370, every: 'third' } } }, r => r.goal === 330 && r.maxGap < 30],
  ['인터벌 400m 6번', { goal: 300, can: 300, min: 32, soft: false, opt: { reps: { n: 6, dist: 400, rest: 200, warm: 1000 } } }, r => r.reps.length === 6 && r.reps.every(x => Math.abs(x.gap) < 25 && x.m >= 400 && x.m < 410) && r.count('repgo') === 5 && r.count('replast') === 1 && r.count('represt') === 5 && r.count('repend') === 1 && r.lines.length <= 15],
  ['인터벌, 90초 쉬고 마무리 1km', { goal: 300, can: 300, min: 45, soft: false, opt: { reps: { n: 6, dist: 400, pause: 90, warm: 1000, cool: 1000 } } }, r => { const c = r.lines.filter(s => s.say === 'represt').map(s => s.t), g = r.lines.filter(s => /repgo|replast/.test(s.say)).slice(1).map(s => s.t); return r.reps.length === 6 && r.reps.every(x => Math.abs(x.gap) < 25) && c.length === 5 && c.every((t, i) => Math.abs(g[i] - t - 88) < 2) && r.count('repend') === 1 && r.count('done') === 1 && r.lines.find(s => s.say === 'done').t - r.lines.find(s => s.say === 'repend').t > 380 && !r.lines.some(s => s.t > r.lines.find(s => s.say === 'repend').t && s.t < r.lines.find(s => s.say === 'done').t); }],
  ['인터벌, 90초 서서 쉼', { goal: 300, can: 300, min: 30, stand: true, soft: false, opt: { reps: { n: 5, dist: 800, pause: 90, warm: 0 } } }, r => r.reps.length === 5 && r.starts.every(g => Math.abs(g) < 3)],
  ['인터벌, 느린 사람도 다시 나란히', { goal: 300, can: 350, min: 40, soft: false, opt: { reps: { n: 5, dist: 1000, rest: 200, warm: 0 } } }, r => r.reps.length === 5 && r.reps.every(x => x.gap > 60 && x.gap < 230) && r.starts.every(g => Math.abs(g) < 2.5) && !r.has('dist')],
  ['인터벌, 같이 가기', { goal: 300, can: 350, min: 30, opt: { reps: { n: 6, dist: 400, rest: 200, warm: 0 } } }, r => r.reps.length === 6 && r.reps.every(x => x.gap < 14)],
  ['인터벌, 서서 쉼', { goal: 300, can: 300, min: 30, stand: true, soft: false, opt: { reps: { n: 6, dist: 400, rest: 200, warm: 400 } } }, r => r.reps.length === 6 && r.starts.every(g => Math.abs(g) < 3) && r.lines.length <= 15 && r.reps.every(x => x.gap < 30)],
  ['인터벌, 신호 끊김', { goal: 300, can: 300, min: 32, soft: false, opt: { reps: { n: 6, dist: 400, rest: 200, warm: 400 } }, act: t => between(400, 440)(t) || between(700, 730)(t) ? { dark: 1 } : {} }, r => r.reps.length === 6 && r.reps.every(x => Math.abs(x.gap) < 80)],
  ['인터벌, 빠르게 뛰다 멈춤', { goal: 300, can: 300, min: 35, soft: false, opt: { reps: { n: 4, dist: 800, rest: 400, warm: 0 } }, act: t => between(60, 100)(t) ? { stop: 1 } : {} }, r => r.reps.length === 4 && r.reps[0].gap > 80 && Math.abs(r.reps[1].gap) < 30],
  ['인터벌, 중간에 오늘 힘들어', { goal: 300, can: 300, min: 30, soft: false, tap: 700, opt: { reps: { n: 6, dist: 400, rest: 200, warm: 0 } } }, r => r.reps.length < 6 && r.lines.every(s => s.t < 700 || !/rep/.test(s.say)) && r.goal > 300],
  ['인터벌, 심박수가 높으면 더 쉼', { goal: 300, can: 300, rest: 95, max: 160, min: 40, soft: false, opt: { reps: { n: 6, dist: 400, rest: 200, warm: 0 } } }, r => r.reps.length === 6 && r.count('heart') <= 3],
  ['시작하자마자 마무리', { can: 328, pace: 330, min: 10, wrap: 60 }, r => r.has('done') && !r.has('duel')],
  ['30분 정하기', { can: 328, pace: 330, min: 35, duel: 1, opt: { time: 1800 } }, r => { const e = r.lines.find(s => /fin|done/.test(s.say)); return r.count('half') === 1 && r.has('last') && e && Math.abs(e.t - 1800) < 40; }],
  ['30분, 걷다 뛰다', { can: 328, pace: 330, min: 40, opt: { time: 1800 }, act: t => t % 300 > 200 ? { walk: 1 } : {} }, r => { const e = r.lines.find(s => /fin|done/.test(s.say)); return e && Math.abs(e.t - 1800) < 120; }],
  ['꼭 3km, 도전 5km', { can: 328, pace: 330, min: 30, metres: 5000, rest: 50, opt: { least: 3000 }, quit: 1200 }, r => r.count('least') === 1 && r.has('done') && !r.may],
  ['꼭 3km 전에 멈추려 함', { can: 328, pace: 330, min: 30, metres: 5000, rest: 50, opt: { least: 3000 }, quit: 600 }, r => r.may && r.has('did')],
];
let bad = 0;
for (const [name, o, ok] of cases) {
  const r = run(o), pass = ok(r) && !r.bad && !r.close && r.rate < 2; if (!pass) bad++;
  if (!pass || process.env.LOG) console.log(pass ? '통과' : '실패', name, `목표 ${pace(r.goal)}, 거리 ${r.minGap.toFixed(0)}~${r.maxGap.toFixed(0)}m, 분당 말 ${r.rate.toFixed(1)}`, r.bad || '', r.close ? '말이 겹침' : '', '\n   ', r.log);
}
console.log(`상황 ${cases.length}개 중 ${cases.length - bad}개 통과`);

{ // 빌드업 계획
  const P = (g, slow, every, m) => buildPlan(g, { slow, every }, m), eq = (a, b) => a.list.join() === b.join(), x = [eq(P(330, 370, 1, 5000), [370, 360, 350, 340, 330]) && P(330, 370, 1, 5000).time === 1750, eq(P(330, 390, 2, 10000), [390, 375, 360, 345, 330]) && P(330, 390, 2, 10000).step === 15, eq(P(330, 370, 2, 5000), [370, 350, 330]) && P(330, 370, 2, 5000).time === 1770, eq(P(330, 390, 'third', 7500), [390, 360, 330]) && P(330, 390, 'third', 7500).time === 2700, eq(P(330, 370, 1, 5250), [370, 360, 350, 340, 330]) && P(330, 370, 1, 5250).time === 1832.5, eq(P(330, 370, 1, 500), [330]), eq(P(330, 330, 1, 3000), [330, 330, 330]), [-5, -2, 3, 5].every(bend => { const p = buildPlan(330, { slow: 390, every: 1, bend }, 6000).list; return p[0] === 390 && p.at(-1) === 330 && p.every((v, i) => !i || v <= p[i - 1]) && (bend > 0) === (p[2] > 366); }), P(300, 370, 1, 42195).list.at(-1) === 300];
  console.log('빌드업 계획', x.every(Boolean) ? '통과' : '실패 ' + x); if (!x.every(Boolean)) process.exitCode = 1;
}
// 무작위 러너: 능력, 습관, 멈춤, 걷기, 신호 끊김, 언덕, 심박 오류를 섞는다
const N = +process.argv[2] || 300, stat = { wrong: 0, able: 0, slow: 0, fit: 0, far: 0, talk: 0, swing: 0, gap: 0 }; let fails = [];
for (let n = 1; n <= N; n++) {
  let q = n * 7919; const u = () => (q = q * 16807 % 2147483647) / 2147483647, goal = 240 + Math.round(u() * 54) * 5, can = goal * (.93 + u() * .24), ev = [];
  for (let t = 200; t < 2400; t += 150 + u() * 500) ev.push({ t, len: 15 + u() * 80, k: ['stop', 'walk', 'dark', 'grade', 'beat', 'v'][Math.floor(u() * 6)], g: .03 + u() * .05, v: .85 + u() * .3 });
  const act = t => { const e = ev.find(e => t > e.t && t < e.t + e.len); return !e ? {} : e.k === 'grade' ? { grade: e.g } : e.k === 'beat' ? { beat: u() < .5 ? null : 200 } : e.k === 'v' ? { v: e.v } : { [e.k]: 1 }; };
  const r = run({ seed: n, goal, can, pace: Math.max(can, goal * (.98 + u() * .06)), follow: u(), tire: u() * .05, watch: u() < .4, cadence: u() < .5, noBeat: u() < .3, rest: 60, min: 40, act, duel: 1, fight: u() < .7 ? .04 : undefined, metres: u() < .5 ? 5000 : 0 });
  if (process.env.WHO && r.maxGap > 40) console.log(n, r.maxGap.toFixed(0), pace(goal), pace(can), r.log);
  const why = r.bad || (r.far > 90 ? `25m 밖에 ${r.far.toFixed(0)}초` : r.close ? '말이 겹침' : r.rate > 2 ? '말이 많음' : r.downs + r.ups > 8 ? '목표가 자꾸 바뀜' : ''); if (why) fails.push([n, why, pace(goal), pace(can), r.log]);
  stat.gap = Math.max(stat.gap, r.maxGap); stat.talk += r.rate / N; stat.swing = Math.max(stat.swing, r.downs + r.ups); if (can < goal * .97) { stat.able++; if (r.goal > goal + 10) stat.wrong++; } if (can > goal * 1.06) { stat.slow++; if (Math.abs(r.goal - can) <= 25) stat.fit++; }
}
console.log(`무작위 ${N}명 중 문제 ${fails.length}명, 최대 거리 ${stat.gap.toFixed(0)}m, 분당 말 ${stat.talk.toFixed(1)}번, 목표 변경 최대 ${stat.swing}번`);
console.log(`여유 있는 사람을 잘못 낮춤 ${stat.wrong}/${stat.able}, 느린 사람의 목표가 실력 ±25초 안 ${stat.fit}/${stat.slow}`);
for (const f of fails.slice(0, 4)) console.log('  ', ...f); 
{ let worst = 0, sum = 0, urge = 0, err = []; for (let n = 1; n <= N; n++) { let q = n * 104729; const u = () => (q = q * 16807 % 2147483647) / 2147483647, goal = 240 + Math.round(u() * 54) * 5, can = goal * (.94 + u() * .2), ev = []; for (let t = 200; t < 2400; t += 150 + u() * 500) ev.push({ t, len: 15 + u() * 150, k: ['stop', 'walk', 'dark', 'v', 'v'][Math.floor(u() * 5)], v: .8 + u() * .4 });
  const act = t => { const e = ev.find(e => t > e.t && t < e.t + e.len); return !e ? {} : e.k === 'v' ? { v: e.v } : { [e.k]: 1 }; }, r = run({ seed: n, goal, can, pace: can, tire: u() * .05, watch: u() < .4, noBeat: u() < .3, rest: 60, min: 40, act, soft: false, duel: u() < .5, metres: u() < .5 ? 5000 : 0, ...(u() < .3 ? { opt: { past: even(6000, 6 * goal) } } : {}) });
  const mine = r.lines.filter(s => /^(dist|tip|drift|closer|seen)$/.test(s.say)), rate = mine.length / 40; sum += rate / N; worst = Math.max(worst, rate); urge = Math.max(urge, mine.filter(s => /tip|drift/.test(s.say)).length); if (r.bad || r.close || r.rate > 2) err.push([n, r.bad || (r.close ? '말이 겹침' : '말이 많음 ' + r.rate.toFixed(1)), r.log]); }
  console.log(`봐주지 않기 무작위 ${N}명 중 문제 ${err.length}명, 뒤처짐 말 분당 평균 ${sum.toFixed(2)}번, 최대 ${worst.toFixed(2)}번, 한 번 달릴 때 재촉 최대 ${urge}번`); for (const e of err.slice(0, 4)) console.log('  ', ...e); if (err.length) bad++; }
{ const go = (top, f, sec = 600, hill = false) => { const h = new Heart(top); let first = null; for (let t = 0; t < sec; t += .25) { h.step(t, .25, f(t), hill); if (h.hot && first === null) first = t; } return { h, first }; };
  const x = [go(180, () => 166).first === null, Math.abs(go(180, () => 168).first - 140) < 1, Math.abs(go(180, () => 176).first - 128) < 1, Math.abs(go(180, () => 168, 600, true).first - 160) < 1, go(200, () => 176).first === null, go(160, () => 150).first > 0, go(null, () => 200).first === null,
    go(180, t => t < 200 ? 170 : 165).h.hot, !go(180, t => t < 200 ? 170 : 162).h.hot, go(180, () => 161).h.high, !go(180, () => 159).h.high, go(180, () => 147).h.roomy, go(180, () => 168, 4000).h.hot, go(180, t => t < 3700 ? 140 : 169, 4000).first === null, go(180, () => 186).h.learned() === 186, go(180, () => 205).h.learned() === 190, go(180, () => 175).h.learned() === null, go(180, t => t % 50 < 40 ? 186 : 170).h.learned() === null];
  const s = new Heart(180); let ups = []; for (let t = 0; t < 1500; t += .25) { const u = s.up; s.step(t, .25, 169, false, 3); if (s.up !== u) ups.push(Math.round(t)); } x.push(ups.length === 1 && Math.abs(ups[0] - 380) < 5 && !s.hot, (() => { const h = new Heart(180); for (let t = 0; t < 1500; t += .25) h.step(t, .25, 169, false, 3 - t / 1500); return h.up === 0; })());
  console.log('심박수 기준', x.every(Boolean) ? '통과' : '실패 ' + x); if (!x.every(Boolean)) bad++; }
// 승부의 난도: 실력이 다른 러너가 30번씩 달리며 난도를 이어받는다
let won = 0, all = 0; const rates = [];
for (let k = 0; k < 8; k++) { let edge = .035, w = 0, n = 0; for (let j = 0; j < 30; j++) { const r = run({ seed: k * 100 + j + 1, can: 300, pace: 330, min: 45, metres: 7000, fight: .02 + k * .008, duel: 1, opt: { duel: { edge } } }); edge = r.edge; if (j > 9) { w += r.won; n += r.won + r.lost; } } won += w; all += n; rates.push((w / n * 100).toFixed(0)); }
console.log(`승부 ${all}번 중 이긴 비율 ${(won / all * 100).toFixed(0)}% (러너별 ${rates.join(', ')})`); if (won / all < .5 || won / all > .7) bad++;
// 컨디션으로 거리 정하기
{ const D = 864e5, now = 1e12, mk = (...km) => km.map((x, i) => ({ at: now - (km.length - i) * 2 * D, d: x * 1000 })), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = [feelPlan(mk(5, 5), 'normal', now) === null, eq(feelPlan(mk(5, 5, 5), 'normal', now), { least: 3.5, dare: 5 }), eq(feelPlan(mk(5, 5, 5), 'long', now), { least: 5, dare: 5.5 }), eq(feelPlan(mk(5, 5, 5), 'light', now), { least: 2.5, dare: 3.5 }), feelPlan(mk(5, 5, 5), 'normal', now + 20 * D).dare <= 3.5, feelPlan(mk(5, 5, 5), 'normal', now + 90 * D) === null];
  for (let i = 0; i < 500; i++) { const a = mk(...Array.from({ length: 5 }, (x, j) => .6 + (i * 7 + j * 13) % 40 / 3)), top = Math.max(...a.map(r => r.d)) / 1000; for (const f of ['light', 'normal', 'long']) { const p = feelPlan(a, f, now); if (!(p.least >= .5 && p.dare > p.least && p.dare <= Math.max(1, top * 1.1 + .1))) ok.push(false); } }
  console.log('컨디션 거리', ok.every(Boolean) ? '통과' : '실패 ' + ok.slice(0, 10)); if (!ok.every(Boolean)) bad++; }
// 기록과 링크
{ const p = even(5000, 1700); const ok = [Math.abs(p.at(p.time(1234)) - 1234) < .01, Math.abs(p.at(1700) - 5000) < .01, p.time(6000) > 2030, p.at(0) === 0]; const g = { n: '민수', d: 5020, s: 1700, p: Array.from({ length: 50 }, (x, i) => (i + 1) * 34) }, x = Share.pack(g), y = Share.open(x);
  ok.push(y.n === '민수', y.p[49] === 1700, Share.open('') === null, Share.open('abc') === null, Share.open(Share.pack({ ...g, p: g.p.map(v => v / 10) })) === null, Share.open(btoa('["<b>",1,1,[]]')) === null, x.length < 400);
  const l = new Log(); for (let t = 0; t <= 1800; t++) l.add(t, t < 900 ? t * 2.8 : 2520 + (t - 900) * 3.2); ok.push(l.p.length === 54, l.facts({ d: 5400, s: 1800, best: 5000, last: { d: 5000, s: 1900 } }).join() === 'plong,pfast,pneg,pstop', new Log().facts({ d: 300, s: 200 }).join() === 'pbase');
  console.log('기록과 링크', ok.every(Boolean) ? '통과' : '실패 ' + ok); if (!ok.every(Boolean)) bad++; }
// 소리의 느낌: 발맞춤, 고요, 추월
{ const go = (path, sec, o = {}) => { const f = new Feel(), r = []; for (let i = 0; i < sec * 4; i++) { const t = i / 4, g = path(t); f.step(.25, g, typeof o === 'function' ? o(t) : o); r.push({ t, g, at: f.at, warm: f.warm, calm: f.calm, pass: f.pass, hunt: f.hunt, win: f.win }); } return r; }, at = (r, t) => r[t * 4], passes = r => r.filter((x, i) => x.pass > 0 && !(r[i - 1]?.pass > 0)).length, jump = r => Math.max(...r.slice(1).map((x, i) => Math.abs(x.at - r[i].at)));
  const beside = go(t => .7 + .5 * Math.sin(t / 7), 900), cool = go(t => t < 300 ? .7 : Math.min(12, .7 + (t - 300) * .4), 340), over = go(t => 8 - t * .4, 60), taken = go(t => -8 + t * .4, 60), waver = go(t => .3 + 1.2 * Math.sin(t / 9), 900), race = go(() => .7, 600, { busy: true }), join = go(t => Math.max(.7, 10 - t * .4), 200);
  const ok = { '발맞춤이 차오름': at(beside, 60).warm > .2 && at(beside, 60).warm < .3 && at(beside, 250).warm === 1, '떨어지면 식음': at(cool, 330).warm < .02, '처음 2분은 숨소리 그대로': at(beside, 140).calm === 0, '고요해짐': at(beside, 280).calm > .95, '다시 돌아옴': at(beside, 350).calm < .05, '떨어지면 숨소리가 바로 살아남': at(cool, 315).calm < .1, '승부에는 고요 없음': race.every(x => !x.calm),
    '따라잡을수록 차오름': at(over, 5).hunt < at(over, 12).hunt && at(over, 17).hunt > .8, '제칠 때만 바람': Math.max(...over.map(x => x.win)) > .95 && taken.every(x => !x.win), '제친 뒤 버티다 가라앉음': at(over, 25).hunt > .4 && at(over, 59).hunt < .05, '나란히 뛸 때는 조용': waver.slice(40).every(x => !x.win) && beside.slice(400).every(x => x.hunt < .35),
    '앞지르기 한 번': passes(over) === 1, '추월당하기 한 번': passes(taken) === 1, '옆에서 흔들리면 추월 아님': !passes(waver), '따라붙기만 하면 추월 아님': !passes(join), '앞지르면 오른쪽 뒤에서 정면으로': (r => r[0].at < -.8 && r.at(-1).at > 3 && r.every((x, i) => !i || x.at > r[i - 1].at))(taken.filter((x, i) => x.pass > 0 || taken[i - 1]?.pass > 0)), '스친 뒤 뒤로': over.find(x => x.t > 19 && x.pass === 0 && x.g < -.4).at < -1.5, '실제 자리와 가까움': [over, taken, waver, join, beside].every(r => r.every(x => Math.abs(x.at - x.g) < 2.6)), '곧 같아짐': Math.abs(at(over, 59).at - at(over, 59).g) < .1 && Math.abs(at(join, 199).at - .7) < .25, '갑자기 튀지 않음': [over, taken, waver, join].every(r => jump(r) < .75) };
  const no = Object.keys(ok).filter(k => !ok[k]); console.log('소리의 느낌', no.length ? '실패 ' + no : '통과'); if (no.length) { bad++; console.log(jump(over), jump(taken), over.filter(x => x.t > 16 && x.t < 26).map(x => x.g.toFixed(1) + '/' + x.at.toFixed(1)).join(' ')); } }
// 다음 사람: 멀어지면 오고, 앞지른 뒤에는 자기 속도로 달리고, 친구 가까이에서는 끼어들지 않는다
{ const go = (v, sec, o = {}) => { const b = new Buddy({ goal: 330, soft: false, metres: 9000, ...o }), r = [], calls = []; let m = 0, s = 2.5; for (let t = .25; t < sec; t += .25) { s += (v(t, b) - s) * .1; m += s * .25; b.tick(t, .25, { mine: m, speed: s, cadence: 172 }); const x = b.next; if (x.call) { calls.push({ sec: x.call, g: x.gap }); x.call = 0; } r.push({ t, on: x.on, body: x.body, g: x.gap, level: x.level, f: b.gap, phase: x.phase }); } return { r, calls, met: b.next.met }; };
  const near = r => r.filter(x => Math.abs(x.body ? x.g : x.f) < 15).length / r.length, slow = go(() => 1000 / 360, 1500), even = go(() => 1000 / 330, 1200), stick = go((t, b) => 1000 / 360 * (b.next.on && b.next.gap > 5 ? 1.04 : 1), 1500), lead = go(() => 1000 / 320, 900), rush = go(t => t < 400 ? 1000 / 360 : 1000 / 290, 1500), stop = go(t => t < 300 ? 1000 / 360 : 0, 400), first = slow.r.findIndex(x => x.on);
  const ok = { '멀어지면 옴': slow.met >= 1 && slow.r[first].f > 28 && slow.r[first].g < -13, '1분 안에 앞지름': slow.r[first + 240].g > 2, '누군가 가까이': near(slow.r) > .6, '맞게 뛰면 안 옴': !even.met && even.r.every(x => x.level === 1), '페이스를 한 번 알려 줌': slow.calls.length === slow.met && slow.calls.every(x => x.sec % 10 === 0 && Math.abs(x.sec - 360) < 12 && x.g < 0 && x.g > -9), '놓치면 다음 사람': go(t => 1000 / (355 + t * .05), 1500).met >= 2, '붙으면 계속 같이': stick.met === 1 && near(stick.r) > .9, '친구를 따라잡으면 물러남': rush.r.some(x => x.on && x.f > 28) && rush.r.every(x => !x.on || Math.abs(x.f) > 13), '멀리 앞서도 옴': rush.r.find(x => x.on && x.f < 0)?.f < -25 && lead.met >= 1 && lead.calls.every(x => x.sec === 320) && lead.r.find(x => x.on).f > -34, '조금 앞설 때는 안 옴': !go(() => 1000 / 328, 1200).met, '멈추면 감': !stop.r.at(-1).on,
    '소리가 없을 때만 자리를 바꿈': [slow, stick, rush, stop].every(({ r }) => r.every((x, i) => !i || x.body === r[i - 1].body || x.level === 0)), '같이 가기에는 없음': !go(() => 1000 / 360, 900, { soft: true }).met, '기록과 달릴 때는 없음': !go(() => 1000 / 360, 900, { past: new Past({ d: 3000, s: 990, p: Array.from({ length: 30 }, (_, i) => (i + 1) * 33) }) }).met };
  const no = Object.keys(ok).filter(k => !ok[k]); console.log('다음 사람', no.length ? '실패 ' + no : '통과'); if (no.length) bad++; }
// 달리다 생기는 일: 늦은 출발, 신호 끊김, 결승선, 멈춘 뒤의 다음 사람, 튄 위치
{ const G = 1000 / 330, go = (sec, v, { live = () => true, ...o } = {}) => { const b = new Buddy({ goal: 330, soft: false, metres: 5000, ...o }), r = []; let m = 0, shown = 0, s = 0; for (let t = .25; t < sec; t += .25) { s += (v(t) - s) * .1; m += s * .25; if (live(t)) shown = m; const k = b.tick(t, .25, { mine: shown, speed: s, live: live(t) }), x = b.next; r.push({ t, g: b.gap, cad: b.cad, say: k?.say, call: x.call, waits: b.waits }); x.call = 0; } return { r, b }; }, at = (x, t) => x.r.find(y => y.t >= t);
  const late = go(200, t => t < 20 ? 0 : G), walk = go(200, t => t < 90 ? 1.4 : G), dark = go(760, () => G, { live: t => !(t > 600 && t < 660) }), end = go(1850, () => G * .92), stop = go(800, t => t > 600 && t < 640 ? 0 : G), warm = go(300, t => t < 200 ? t % 60 < 30 ? 1.6 : 2.2 : G), after = go(2100, t => t < 1700 ? G : 1.4), wave = go(1650, t => G * (t % 120 < 60 ? 1.15 : .85)), far = go(1500, () => G * .75), tap = (() => { const b = new Buddy({ goal: 330, soft: false, metres: 5000 }); let m = 0, t = .25, g; for (; t < 900; t += .25) { m += G * .85 * .25; b.tick(t, .25, { mine: m, speed: G * .85 }); } g = b.gap; b.ease(m); for (; t < 930; t += .25) { m += G * .8 * .25; b.tick(t, .25, { mine: m, speed: G * .8 }); } return [g, b.gap]; })(), rare = go(1500, () => G, { live: t => t % 5 < 4, duel: { on: true, final: true } }), past = go(300, t => t < 10 ? 0 : G, { past: even(5000, 1650) });
  const leap = bad => { const tr = new Tracker(330); tr.start(0); for (let t = 0; t <= 600; t++) tr.fix({ lat: 37.5 + (t * G + (t > 300 && t < 320 ? bad : 0)) / 111195, lon: 127, acc: 8, speed: G, alt: null, t: t * 1000 }); return Math.abs(tr.distance(600000) - 600 * G); };
  const ok = { '서 있으면 친구도 섬': at(late, 15).g < 3 && at(late, 15).cad === 0, '같이 출발': Math.abs(at(late, 60).g) < 5, '걷다가 뛰어도 같이 출발': at(walk, 60).cad === 112 && Math.abs(at(walk, 130).g) < 5, '지난 기록도 같이 출발': Math.abs(at(past, 60).g) < 5, '신호가 끊겨도 곁에': dark.r.filter(x => x.t > 590 && x.t < 700).every(x => Math.abs(x.g) < 8), '결승선에서 기다림': end.r.some(x => x.waits && !x.cad) && end.b.doneGap > 350 && end.r.filter(x => x.waits && x.say).map(x => x.say).join() === 'dist,seen,done' && Math.abs(end.r.at(-1).g) < 5, '멈춘 뒤에도 원래 속도의 다음 사람': stop.r.find(x => x.call)?.call === 330, '몸풀기 조깅에는 안 떠남': warm.r.filter(x => x.t < 260).every(x => Math.abs(x.g) < 6), '완주 기록은 결승선까지': Math.abs(after.b.fin.d - 5000) < 5 && Math.abs(after.b.fin.s - 1653) < 12 && after.b.log.p.length === 50, '출렁여도 다음 사람이 들락날락하지 않음': wave.b.next.met <= 2, '멀면 100m 마다': far.r.filter(x => x.say === 'dist').length <= 14, '오늘 힘들어면 30초 안에 옆': tap[0] > 100 && Math.abs(tap[1]) < 4, '신호가 고르지 않으면 승부 없음': !rare.r.some(x => x.say === 'duel'), '다음 목표': nextGoal(330, 335) === null && nextGoal(270, 362) === 360 && nextGoal(420, 331) === 330 && nextGoal(330, 345) === 345, '튄 위치': [15, 30, 60].every(x => leap(x) < 8) };
  const no = Object.keys(ok).filter(k => !ok[k]); console.log('달리다 생기는 일', no.length ? '실패 ' + no : '통과'); if (no.length) bad++; }
// 존2: 심박수는 30초쯤 늦게 따라온다. 친구 자리와 말이 맞는지
{ const go = ({ v0 = 2.4, k = 70, obey = true, hr = () => true, stop = [0, 0], gps = true, push = () => 1, min = 40, delay = 0 }) => { const b = new Buddy({ goal: 420, zone: { lo: 108, hi: 126, time: min * 60 }, top: 180, first: 'goalzone' }), r = [], says = [], old = []; let m = 0, sp = 0, h = 80, v = v0;
    for (let t = 0; t < min * 60 + 60; t += .25) { const g = b.gap; if (obey) v = Math.max(1.5, Math.min(3.6, v + (g < -2 ? -.0012 * Math.min(6, -g) : g > 3 ? .0008 * Math.min(6, g) : 0))); const halt = t > stop[0] && t < stop[1]; sp += ((halt ? 0 : v * push(t)) - sp) * .12; m += sp * .25; h += (80 + sp * k * .28 * (1 + Math.max(0, t - 1200) / 36000) - h) * (1 - Math.exp(-.25 / 35)); old.push(Math.round(h)); const beat = old[Math.max(0, old.length - 1 - delay * 4)];
      const s = b.tick(t, .25, { mine: gps ? m : 0, speed: gps ? sp : 0, live: gps, beat: hr(t) ? beat : null, cadence: gps ? null : 165 }); if (s) says.push({ t, k: s.say }); r.push({ t, g: b.gap, h: b.zone.h, kind: b.zone.kind, e: b.effort }); } return { b, r, says, n: k => says.filter(x => x.k === k).length, room: Math.min(...says.slice(1).map((x, i) => x.t - says[i].t)) }; };
  const fit = go({ v0: 2.1 }), fast = go({ v0: 2.9 }), deaf = go({ v0: 3, obey: false }), slow = go({ v0: 1.6, k: 55, obey: false }), late = go({ v0: 2.9, delay: 5 }), none = go({ v0: 2.8, hr: () => false }), even = go({ v0: 2.4, hr: () => false, obey: false }), gone = go({ v0: 2.1, hr: t => t < 900 || t > 1500 }), rush = go({ v0: 2.1, obey: false, hr: t => t < 900, push: t => t > 1000 && t < 1100 ? 1.35 : 1 }), light = go({ v0: 2.2, stop: [900, 960] }), mill = go({ v0: 2.6, gps: false }), all = [fit, fast, deaf, slow, late, none, even, gone, light, mill];
  const ok = { '맞으면 옆': fit.r.every(x => Math.abs(x.g - .7) < .5) && fit.says.length <= 4, '넘기 전에 먼저 처짐': fast.r.find(x => x.g < -1).h < 126 && fast.says.findIndex(x => x.k === 'zup') < fast.says.findIndex(x => x.k === 'zover'), '넘으면 뒤에서 거친 숨': deaf.r.filter(x => x.t > 200 && x.t < 2400).every(x => x.g < -8 && x.e > .6), '듣고 늦추면 돌아옴': fast.b.zone.inside > 2160 && late.b.zone.inside > 2100, '낮으면 앞에서 부름': slow.r.filter(x => x.t > 300 && x.t < 2400).every(x => x.g > 3) && slow.n('zunder') > 3, '처음에는 재촉하지 않음': slow.says.every(x => !/zunder|zslow/.test(x.k) || x.t > 200), '심박수 없이도': [none, even].every(x => x.says.length === 2 && !x.b.zone.known && x.r.every(y => Math.abs(y.g - .7) < .1)), '심박수가 끊겨도 곁에': gone.r.filter(x => x.t > 880 && x.t < 1560).every(x => Math.abs(x.g) < 5), '끊긴 동안 빨라지면 알림': rush.says.some(x => x.k === 'zfast' && x.t > 1000 && x.t < 1110) && rush.r.some(x => x.g < -2), '신호등 뒤에 재촉하지 않음': light.says.length <= 4 && light.r.filter(x => x.t > 905 && x.t < 1030).every(x => Math.abs(x.g) < 4), '러닝머신': mill.b.zone.inside > 2000, '말은 가끔': all.every(x => x.says.length <= 15 && x.room >= 8), '끝을 알림': all.every(x => x.n('zdone') === 1), '첫마디': all.every(x => x.says[0].t < 1), '부드럽게': all.every(x => x.r.every((y, i, a) => !i || Math.abs(y.g - a[i - 1].g) < .4)) };
  const no = Object.keys(ok).filter(k => !ok[k]); console.log('존2', no.length ? '실패 ' + no : '통과'); if (no.length) bad++; }
const pass = !bad && !fails.length && stat.wrong <= stat.able * .05; console.log(pass ? '통과' : '실패'); process.exit(pass ? 0 : 1);
