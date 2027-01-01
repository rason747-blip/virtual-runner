{
const $ = i => document.getElementById(i), snd = new FriendSound();
const pace = s => { if (s === null || s > 1800) return '-'; s = Math.round(s); return Math.floor(s / 60) + "'" + String(s % 60).padStart(2, '0') + '"'; };
const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const S = { goal: 330, len: 5, top: 0, zw: null, zmins: 0, zlo: 0, zhi: 0, mode: 'run', lead: 'hard', voice: 'f', ear: 'both', fit: '1', with: 'pace', duel: 'on', by: '', mins: 30, feel: 'normal', train: 'pace', fast: 0, slow: 0, every: '1', bend: 0, reps: 6, rep: '400', rest: '200', restBy: 'time', pause: '90', warm: 'on', cool: 'on', cad: 180, age: 0 };
try { const o = JSON.parse(localStorage.getItem('friend') || '{}'); if (!o.main) delete o.lead; if (!(o.main >= 5)) delete o.mode; delete o.hr; if (o.easy) { if (o.train === 'zone') o.goal = o.easy; delete o.easy; } if (!(o.main >= 3)) { delete o.len; delete o.by; } delete o.ear; delete o.step; Object.assign(S, o); } catch {}
S.main = 5; // 5: 시계를 연결해도 페이스는 휴대폰이 잰다. 기본이 1: '봐주지 않기', 3: 거리 5km, 로 바뀌었다. 심박수는 존2에서만 쓴다. 전에 저장된 선택은 한 번만 새 기본으로 바꾸고, 그 뒤에 고른 것은 지킨다
// 휴대폰 안에만 저장하는 기록: runs 최근 달리기, duel 이번 달 전적, vow 다음 약속, rival 친한 친구의 기록
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const runs = () => { const a = get('runs', []); return Array.isArray(a) ? a.filter(r => r && r.d > 0 && r.s > 0 && Array.isArray(r.p)) : []; }, lastRun = () => runs().filter(r => !r.reps && r.d >= 1000 && r.p.length >= 10).at(-1) || null;
const tally = () => { const n = new Date(), m = n.getFullYear() + '-' + (n.getMonth() + 1), t = get('duel', null) || { edge: .035 }; return t.m === m ? t : { m, w: 0, l: 0, edge: t.edge || .035, last: t.last }; };
const rival = () => { const v = get('rival', null); return v && Array.isArray(v.p) && v.d > 0 && v.s > 0 ? v : null; }, about = r => `${(r.d / 1000).toFixed(2)} km, 1km에 ${pace(r.s / r.d * 1000)}`;
const PRAISE = { plong: '지금까지 중에 제일 멀리 뛰었어요.', pfast: '지난번보다 빨라졌어요.', pclimb: '오르막에서 한 번도 걷지 않았어요.', pneg: '뒤로 갈수록 빨라졌어요.', psteady: '페이스가 아주 골랐어요.', pstop: '한 번도 멈추지 않았어요.', pagain: '쉬었다가 다시 뛰었어요.', pbase: '오늘 나온 것만으로도 잘했어요.' };
if (!S.top) S.top = S.max ? Math.min(220, Math.round(S.max / HEART.rest)) : 180; delete S.max; // 예전에 정한 쉬어 갈 심박수를 그대로 잇는다
if (!S.by) S.by = S.len ? 'dist' : 'free'; S.len ||= 5;
// 오늘 달릴 양: metres 목표 거리, least 이만큼이면 성공, time 목표 시간. 모두 없으면 달리면서 정한다
const by = () => S.train === 'pace' ? S.by : S.train === 'zone' ? 'time' : 'dist', repSet = () => ({ n: S.reps, dist: +S.rep, rest: +S.rest, pause: S.restBy === 'time' ? +S.pause : 0, warm: S.warm === 'on' ? 1000 : 0, cool: S.cool === 'on' ? 1000 : 0 });
// 훈련 설명: 어떤 방식인지, 친구가 무엇을 돕는지, 무엇이 좋아지는지
const HOW = {
  pace: ['방식: 같은 속도로 끝까지 달립니다.', '친구: 목표 속도를 대신 지켜 줍니다. 발소리가 멀어지면 내가 느려진 것입니다.', '효과: 대회 페이스가 몸에 익습니다.'],
  build: ['방식: 천천히 시작해 정한 간격마다 조금씩 빨라집니다.', '친구: 언제 얼마나 빨라질지 맞춰 줍니다. 시계를 보지 않고 발소리만 따라가면 됩니다.', '효과: 후반에 버티는 힘이 생깁니다.'],
  int: ['방식: 빠르게 뛰기와 천천히 뛰기를 번갈아 합니다.', '친구: 출발과 쉴 때를 말해 줍니다. 빠를 때는 치고 나가고, 쉴 때는 돌아와 같이 숨을 고릅니다.', '효과: 속도와 심폐 능력이 좋아집니다.'],
  zone: ['방식: 시계에 설정된 존2 심박수로 편하게 오래 달립니다. 시계가 꼭 필요합니다.', '친구: 이번에는 내가 친구를 데리고 갑니다. 옆에서 들리면 존2입니다. 심박수가 넘으면 뒤로 처지고, 낮아지면 앞에서 부릅니다.', '효과: 오래 달리는 힘의 바탕이 됩니다.']
};
// 인터벌은 페이스를, 존2는 시간을 따로 기억한다. S.goal 은 늘 지금 훈련의 페이스다
const train = k => {
  const swap = (a, b, v) => { [S[a], S[b]] = [S[b] || v, S[a]]; }; if (S.train === k) return; if (S.train === 'int') swap('goal', 'fast'); if (S.train === 'zone') swap('mins', 'zmins');
  if (k === 'int') swap('goal', 'fast', Math.max(180, S.goal - 30)); if (k === 'zone') swap('mins', 'zmins', 40); S.train = k; if (k === 'build' && S.slow <= S.goal) S.slow = 0; };
// 빌드업의 시작 페이스. 정한 적이 없으면(0) 마지막보다 40초 느리게 시작한다. 두 페이스가 엇갈리면 다른 쪽이 따라온다
const climb = () => ({ slow: S.slow || Math.min(600, S.goal + 40), every: S.every === 'third' ? 'third' : +S.every, bend: S.bend });
const setPace = (k, v) => { v = Math.max(180, Math.min(600, v)); if (S.train === 'build') { S.slow = climb().slow; if (k === 'goal') S.slow = Math.max(S.slow, v); else S.goal = Math.min(S.goal, v); } S[k] = v; };
// 존2 심박수 범위. 가민이 보낸 값(zw)이 먼저고, 없으면 직접 넣은 값이나 최대 심박수의 60~70%
const band = () => S.zw ? { lo: S.zw[0], hi: S.zw[1] } : ({ lo: S.zlo || Math.round(S.top * .6), hi: S.zhi || Math.round(S.top * .7) });
const aim = () => { if (S.train === 'zone') return { metres: 0, zone: { ...band(), time: S.mins * 60 } }; if (S.train === 'int') return { metres: 0, reps: repSet() }; if (S.train === 'build') return { metres: S.len * 1000, build: climb() }; if (S.by === 'time') return { metres: 0, time: S.mins * 60 }; if (S.by === 'free') return { metres: 0 }; const f = S.by === 'feel' && feelPlan(runs(), S.feel, Date.now()); return f ? { metres: f.dare * 1000, least: f.least * 1000 } : { metres: S.len * 1000 }; };
let feel = new Feel(), tr = null, bud = null, cad = null, fix = null, gpsId = null, demo = false, demoV = 0, lock = null, prev = 0, gap = 0, endAsk = 0, beats = 0, beatN = 0;
const watch = { beat: null, beatAt: 0, speed: null, cadence: null, total: null, runAt: 0, state: null, more: null }; // 시계나 센서가 보낸 마지막 값
const links = []; // 연결한 기기들. 시계와 심박 벨트처럼 여러 대를 함께 쓸 수 있다
const holdOf = l => l?.cloud ? 15000 : 6000; // 인터넷을 거치는 시계 앱은 늦게 올 수 있어 더 기다린다
const beatNow = t => watch.beat !== null && t - watch.beatAt < holdOf(watch.beatBy) + 2000 ? watch.beat : null, watchRuns = t => S.mode === 'virtual' && watch.speed !== null && t - watch.runAt < holdOf(watch.runBy);

const wide = () => { $('len').style.width = Math.max(.6, $('len').value.replace('.', '').length * .45 + ($('len').value.includes('.') ? .24 : 0) + .1) + 'em'; }; // 숫자 길이만큼만 넓혀 가운데에 둔다
// 인터벌과 빌드업 계획을 두 줄로 보여 준다
const far = m => m >= 1000 ? +(m / 1000).toFixed(1) + ' km' : m + ' m', long = s => [s >= 60 && Math.floor(s / 60) + '분', s % 60 && s % 60 + '초'].filter(Boolean).join(' ');
function repSay() {
  const r = repSet(), gap = r.pause ? r.pause < 120 ? r.pause + '초' : long(r.pause) : `천천히 ${far(r.rest)}`;
  return [r.warm && '몸풀기 1 km', `${far(r.dist)} ${r.n}번, 사이에 ${gap}`, r.cool && '마무리 1 km'].filter(Boolean).join(' → ') + `<br>${far(r.dist)}를 ${long(Math.round(S.goal * r.dist / 1000))}에, 모두 ${far(r.dist * r.n)}를 빠르게 뜁니다.`;
}
function buildSay() {
  const { list, len, step, time } = buildPlan(S.goal, climb(), S.len * 1000), n = list.length, all = Math.round(time / 10) * 10, h = Math.floor(all / 3600), m = Math.floor(all % 3600 / 60), s = all % 60, took = `모두 ${[h && h + '시간', (m || !h) && m + '분', !h && s && s + '초'].filter(Boolean).join(' ')}쯤 걸립니다.`;
  if (n < 2) return `거리가 짧아 처음부터 ${pace(S.goal)}로 뜁니다.<br>${took}`; if (S.goal === climb().slow) return `시작과 마지막이 같아 같은 페이스로 뜁니다.<br>${took}`;
  const by = Math.round(step), row = (n > 5 ? [...list.slice(0, 3), '…', list.at(-1)] : list).map(x => x === '…' ? x : pace(x)).join(' → ');
  return `${row}<br>${S.every === 'third' ? `${+(len / 1000).toFixed(1)} km쯤마다` : `${S.every} km마다`} ${S.bend ? `빨라지고, 폭은 ${S.bend > 0 ? '뒤로 갈수록 커집니다.' : '처음이 가장 큽니다.'}` : `${by === step ? '' : '약 '}${Math.max(1, by)}초씩 빨라지고,`} ${took}${step > 20.01 ? ' 한 번에 빨라지는 폭이 커서 조금 가파릅니다.' : ''}`;
}
// 페이스 그래프. 위로 갈수록 빠르다. 창이 열려 있는 동안에는 세로 눈금을 그대로 두어 끄는 만큼만 움직인다
let view = null, kept = null;
function draw(small) {
  const b = climb(), M = S.len * 1000, { list, len } = buildPlan(S.goal, b, M), n = list.length, [hi, lo] = small ? [b.slow, S.goal] : view, W = small ? 340 : 390, L = small ? 0 : 22, H = small ? 46 : 214, top = small ? 3 : 40, low = small ? 40 : 176;
  const X = m => +(L + (W - 2 * L) * m / M).toFixed(1), Y = p => +(low - (low - top) * (hi - p) / Math.max(1, hi - lo)).toFixed(1), end = i => i < n ? i * len : M, mid = i => (X(end(i)) + X(end(i + 1))) / 2;
  let d = `M${X(0)} ${Y(list[0])}`; list.forEach((p, i) => { d += `${i ? `V${Y(p)}` : ''}H${X(end(i + 1))}`; }); const area = `<path d="${d}V${H}H${X(0)}Z" fill="${small ? 'rgba(0,0,0,.22)' : 'rgba(197,64,42,.55)'}"/><path d="${d}" fill="none" stroke="#ffd24a" stroke-width="${small ? 2.5 : 3}"/>`;
  if (small) return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${area}</svg>`;
  const at = [mid(0), (mid(0) + mid(n - 1)) / 2, mid(n - 1)], mP = buildAt(S.goal, b, .5), dots = [[at[0], b.slow], ...(n > 2 && b.slow > S.goal ? [[at[1], mP]] : []), [at[2], S.goal]];
  const names = list.map((p, i) => n < 7 || i === 0 || i === n - 1 ? `<text x="${mid(i)}" y="${Y(p) - 17}" text-anchor="middle">${pace(p)}</text>` : '').join(''), marks = [...Array(n + 1).keys()].filter(i => n < 11 || i === 0 || i === n).map(i => `<text class="x" x="${X(end(i))}" y="${H - 8}" text-anchor="middle">${+(end(i) / 1000).toFixed(1)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H + 4}" data-px="${((low - top) / (hi - lo)).toFixed(4)}" data-n="${n}" data-slow="${b.slow}" data-goal="${S.goal}" data-bend="${S.bend}" role="img" aria-label="${pace(b.slow)}에서 ${pace(S.goal)}까지">${area.replaceAll(`V${H}`, `V${H - 26}`)}${names}${marks}${dots.map(([x, p]) => `<circle cx="${x}" cy="${Y(p)}" r="9" fill="#ffd24a" stroke="#14110e" stroke-width="3"/>`).join('')}</svg>`;
}
const sheet = on => { $('sheet').hidden = !on; view = null; if (on) kept = [S.slow, S.goal, S.bend]; ui(); };
$('planB').onclick = () => sheet(true); $('sheetX').onclick = $('sheetOk').onclick = () => sheet(false); $('undo').onclick = () => { [S.slow, S.goal, S.bend] = kept; view = null; ui(); };
function plot() {
  const b = climb(), n = S.train === 'build' ? buildParts(b.every, S.len * 1000).n : 0; $('planB').hidden = n < 2; if (n < 2) { $('sheet').hidden = true; return; } $('mini').innerHTML = draw(true); if ($('sheet').hidden) return;
  if (!view || b.slow > view[0] || S.goal < view[1]) view = [Math.max(b.slow, S.goal + 20) + 30, S.goal - 30]; $('graph').innerHTML = draw(false); $('planT').innerHTML = buildSay(); $('bendB').hidden = n < 3 || b.slow === S.goal; $('undo').disabled = String(kept) === String([S.slow, S.goal, S.bend]);
}
// 존2 첫 화면: 심박수가 들어오고 있는지 알려 준다
let pulse = false; function heartSay() { const b = beatNow(Date.now()); pulse = b !== null; $('zoneT').textContent = pulse ? `지금 심박수 ${b}. ${S.zw ? '범위는 시계에서 가져왔습니다.' : watch.beatBy?.cloud ? '시계 앱을 새 파일로 바꾸면 범위도 시계에서 가져옵니다.' : ''}` : links.length ? '시계에서 앱을 켜면 심박수가 들어옵니다.' : '시계를 연결해야 할 수 있는 훈련입니다. 가민은 존2 범위도 가져옵니다.'; }
setInterval(() => { if (!tr && S.train === 'zone' && !$('setup').hidden) { const was = pulse; heartSay(); if (pulse !== was) ui(); } }, 1000);
// 훈련을 바꾸면 늘 새 트랙이 오른쪽에서 들어와 있던 트랙을 덮는다. 처음 열 때는 움직이지 않는다
let laid = null; const cover = T => { if (laid === T) return; const c = $('skin').classList; for (const k in SKY) { c.toggle('w-' + k, k === laid); c.toggle('n-' + k, k === T); } c.toggle('go', laid !== null); laid = T; };
function ui() {
  $('goal').textContent = pace(S.goal); $('goal').classList.toggle('long', S.goal >= 600); if (document.activeElement !== $('len')) $('len').value = S.len; wide(); $('mins').textContent = S.mins; $('reps').textContent = S.reps; $('cad').textContent = S.cad; $('max').textContent = S.top; { const z = band(); $('zlo').textContent = z.lo; $('zhi').textContent = z.hi; $('zone').textContent = `${z.lo}-${z.hi}`; }
  document.querySelectorAll('[data-k] button').forEach(b => b.setAttribute('aria-pressed', S[b.parentNode.dataset.k] === b.dataset.v));
  const me = lastRun(), rv = rival(), T = S.train, w = T === 'pace' ? S.with : 'pace'; if (w === 'me' && !me || w === 'rv' && !rv) { S.with = 'pace'; return ui(); } $('skin').classList.toggle('on', T !== 'pace' && T !== 'zone'); $('skin').classList.toggle('int', T === 'int'); $('skin').classList.toggle('zone', T === 'zone'); cover(T); if (!$('setup').hidden) document.querySelector('[name=theme-color]').content = SKY[T];
  document.querySelector('[data-v=me]').disabled = !me; document.querySelector('[data-v=rv]').disabled = !rv; $('leadTop').hidden = w !== 'pace'; $('paceBox').hidden = w !== 'pace' || T === 'zone'; $('leadBox').hidden = w !== 'pace' || T === 'int'; $('withBox').hidden = $('byBox').hidden = T !== 'pace'; $('repBox').hidden = T !== 'int'; $('whoBox').hidden = T !== 'pace'; $('withT').hidden = T !== 'build'; $('planBox').hidden = T === 'pace' || T === 'zone'; $('zoneBox').hidden = T !== 'zone'; $('rHr').hidden = T !== 'zone' || !!S.zw; $('rFriend').hidden = T === 'zone'; $('rWarm').hidden = T !== 'int'; $('byT').hidden = T !== 'pace' || S.by === 'dist'; $('stepBox').hidden = $('slowBox').hidden = T !== 'build'; $('paceBox').classList.toggle('two', T === 'build');
  $('trainT').innerHTML = HOW[T].map(x => x.replace(/^(.+?): /, '<b>$1</b> ')).join('<br>');
  $('goalT').textContent = T === 'build' ? '마지막 페이스' : T === 'int' ? '빠르게 뛸 페이스' : '1km 페이스';
  const old = w === 'me' ? me : w === 'rv' ? rv : null; $('pastBox').hidden = !old; if (old) { $('pastP').textContent = pace(old.s / old.d * 1000); $('pastT').textContent = `${(old.d / 1000).toFixed(2)} km를 달린 평균 페이스`; }
  $('pauseBox').hidden = S.restBy !== 'time'; $('restBox').hidden = S.restBy === 'time';
  $('slow').textContent = pace(climb().slow); $('slow').classList.toggle('long', climb().slow >= 600);
  if (T === 'zone') heartSay(); else if (T !== 'pace') { const x = T === 'build' ? buildSay() : repSay(); $('planA').innerHTML = x; $('withT').textContent = x.split('<br>')[1]; } else $('whoT').textContent = w === 'me' ? '지난번 기록 그대로 뜁니다.' : w === 'rv' ? `${rv.n || '친구'}의 기록 그대로 뜁니다.` : !me ? '1 km 넘게 달리면 지난번의 나와 뛸 수 있습니다.' : !rv ? '친한 친구는 기록 링크를 받으면 켜집니다.' : '고른 페이스로 함께 뜁니다.';
  plot(); const plan3 = feelPlan(runs(), S.feel, Date.now()); if (S.by === 'feel' && !plan3) { S.by = 'dist'; return ui(); } document.querySelector('[data-v=feel]').disabled = !plan3;
  $('distBox').hidden = by() !== 'dist' || T === 'int'; $('timeBox').hidden = by() !== 'time'; $('feelBox').hidden = by() !== 'feel';
  $('byT').textContent = S.by === 'dist' ? '' : S.by === 'free' ? '페이스만 맞춰 뛰고 2 km마다 거리를 알려 줍니다. 끝내고 싶을 때 종료하거나 "마지막 500 m"를 누르세요.' : S.by === 'time' ? '시간에 맞춰 마지막 500 m를 알려 줍니다.' : `${plan3.least} km만 뛰어도 성공, ${plan3.dare} km에 도전합니다. 최근 기록에 맞춘 거리입니다.`;
  const y = tally(); $('duelT').textContent = S.duel === 'on' && T === 'build' ? '마지막 500 m는 결승선까지 겨룹니다.' : S.duel === 'on' ? '10분 넘게 달리면 가끔 1분 승부를 걸고, 마지막 500 m는 결승선까지 겨룹니다. 언덕이나 밤에는 걸지 않습니다.' : '승부 없이 함께 뜁니다.'; $('tally').textContent = y.w + y.l ? `이번 달 ${y.w}승 ${y.l}패` : '';
  if (document.activeElement !== $('age')) $('age').value = S.age || ''; $('topT').textContent = (S.age ? `${S.age}세로 계산하면 ${topOf(S.age)}입니다. ` : '') + '직접 잰 값이 있으면 눈금이나 숫자로 바꾸세요. 달리면서 더 높은 값이 1분 넘게 나오면 자동으로 올립니다.';
  const paced = links.some(l => l.run);
  // 아래쪽 줄에 지금 값을 보여 준다
  $('vFriend').textContent = w === 'me' ? '지난번의 나' : w === 'rv' ? '친한 친구' : (S.lead === 'soft' ? '같이 가기' : '봐주지 않기') + (T === 'int' ? '' : S.duel === 'on' ? ', 승부 가끔' : ', 승부 없음');
  $('vWarm').textContent = S.warm === 'on' ? S.cool === 'on' ? '1 km씩' : '몸풀기만' : S.cool === 'on' ? '마무리만' : '없음'; $('vHr').textContent = `최대 ${S.top}`; $('vVoice').textContent = `${S.voice === 'm' ? '남성' : '여성'}, ${S.cad}걸음`; $('vGear').textContent = S.mode === 'run' ? '휴대폰 위치' : '시계나 센서';
  $('modeT').textContent = S.mode === 'run' ? '거리와 페이스를 휴대폰 위치로 잽니다. 야외에서 추천합니다. 시계 앱을 연결하면 시작과 멈춤은 시계를 따릅니다.' : links.length && !paced ? '연결한 기기는 페이스를 보내지 않습니다. 휴대폰 위치를 골라 주세요.' : '페이스를 보내는 시계나 발 센서가 있을 때 고르세요. 러닝머신에서도 쓸 수 있습니다. 신호가 끊기면 휴대폰 위치로 잽니다.';
  $('leadT').textContent = T === 'int' ? S.lead === 'soft' ? '조금만 앞에서 이끌어 줍니다.' : '정한 페이스 그대로 치고 나갑니다. 뒤처져도 다음 번은 나란히 출발합니다.' : S.lead === 'soft' ? '돌아와 이끌어 주고, 그래도 힘들면 목표를 낮춥니다.' : S.with === 'pace' ? '끝까지 목표 페이스로 달립니다. 멀어지면 다른 러너가 뒤에서 와서 앞을 달려 줍니다.' : '끝까지 목표 페이스로 달리고, 멀어지면 거리를 알려 줍니다.';
  const t = Date.now(), ok = fix && fix.acc <= RUN.maxAcc || watchRuns(t) || T === 'zone' && gpsId !== null && beatNow(t) !== null; off = S.mode === 'run' && gpsId === null; $('start').disabled = !ok && !off; $('start').textContent = ok ? '같이 달리기' : off ? '위치 켜고 달리기' : S.mode === 'run' ? '위치를 찾는 중' : paced ? '페이스 신호를 기다리는 중' : '기기를 연결해 주세요';
  if (T === 'zone' && !pulse) { $('start').disabled = links.length > 0; $('start').textContent = links.length ? '시계를 기다리는 중' : '시계 연결하기'; } // 존2는 심박수가 들어와야 시작한다
  snd.goal = T === 'pace' ? S.goal : 0; if (snd.bags.start) snd.bags.start = null; snd.voice = S.voice; snd.ear = S.ear; snd.fit = S.fit; snd.route(); try { localStorage.setItem('friend', JSON.stringify(S)); } catch {}
}
const fitText = $('fitT').textContent;
$('setup').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, k = b.parentNode.dataset.k;
  if (d.g) setPace('goal', S.goal + +d.g); if (d.l) setPace('slow', climb().slow + +d.l); if (d.e) S.bend = Math.max(-5, Math.min(5, S.bend + +d.e)); if (d.m) S.len = Math.max(.5, Math.min(100, Math.round((S.len + +d.m) * 100) / 100)); if (d.n) S.mins = Math.max(10, Math.min(300, S.mins + +d.n)); if (d.r) S.reps = Math.max(2, Math.min(30, S.reps + +d.r)); if (d.c) S.cad = Math.max(150, Math.min(210, S.cad + +d.c)); if (d.b) { S.top = Math.max(140, Math.min(220, S.top + +d.b)); S.zlo = S.zhi = 0; } if (d.y) zoneTo('zlo', band().lo + +d.y); if (d.z) zoneTo('zhi', band().hi + +d.z);
  if (k === 'train') train(d.v); else if (k) S[k] = d.v; if (d.g || d.l || d.e || d.m || d.n || d.r || d.c || d.b || d.y || d.z || k) ui();
  if (k === 'fit') { $('fitT').textContent = fitText; snd.pass().catch(() => { $('fitT').textContent = '소리를 받지 못했습니다. 다시 누르세요.'; }); } else snd.stopPass();
});
// 숫자를 두 번 눌러 직접 넣은 값. 페이스는 530, 5'30, 5:30 모두 5분 30초로 읽는다
$('setup').addEventListener('change', e => {
  const k = e.target.dataset.set; if (!k) return; const m = e.target.value.match(/\d+/g) || []; let v = +m[0];
  if (k === 'goal' || k === 'slow') { let s = +(m[1] || 0); if (!m[1] && v >= 100) { s = v % 100; v = Math.floor(v / 100); } v = s < 60 ? v * 60 + s : NaN; }
  const [lo, hi] = { goal: [180, 600], slow: [180, 600], mins: [10, 300], reps: [2, 30], cad: [150, 210], max: [140, 220], zlo: [80, 200], zhi: [80, 200] }[k]; if (v > 0) { v = Math.max(lo, Math.min(hi, v)); if (k === 'goal' || k === 'slow') setPace(k, v); else if (k[0] === 'z') zoneTo(k, v); else { S[k === 'max' ? 'top' : k] = v; if (k === 'max') S.zlo = S.zhi = 0; } } ui();
});
// 나이를 넣으면 최대 심박수를 어림해 채운다(208 - 0.7 x 나이)
const zoneTo = (k, v) => { const z = band(); v = Math.max(80, Math.min(200, v)); S.zlo = k === 'zlo' ? Math.min(v, 192) : Math.min(z.lo, Math.max(88, v) - 8); S.zhi = k === 'zhi' ? Math.max(v, 88) : Math.max(z.hi, S.zlo + 8); }; // 아래와 위는 적어도 8 차이
const topOf = a => Math.max(140, Math.min(220, Math.round(208 - .7 * a)));
$('age').oninput = () => { const a = +$('age').value.replace(/\D/g, ''); if (a >= 10 && a <= 99) { S.age = a; S.top = topOf(a); S.zlo = S.zhi = 0; ui(); } }; $('age').onchange = $('age').onblur = () => ui(); $('age').onkeydown = e => { if (e.key === 'Enter') $('age').blur(); };
// 거리 직접 입력. 쉼표로 쓴 소수점도 받는다
const typed = () => { const v = parseFloat($('len').value.replace(',', '.')); if (Number.isFinite(v) && v > 0) S.len = Math.max(.5, Math.min(100, Math.round(v * 100) / 100)); wide(); };
$('len').onfocus = () => $('len').select(); $('len').oninput = typed; $('len').onchange = $('len').onblur = () => { typed(); $('len').value = S.len; ui(); }; $('len').onkeydown = e => { if (e.key === 'Enter') $('len').blur(); };

// 심박수(0x180D)와 러닝 센서(0x1814)는 블루투스 표준이라 제조사와 상관없이 같은 방법으로 받는다
const BLE = ['heart_rate', 'running_speed_and_cadence'];
function linkUi(note) {
  $('ble').textContent = links.length ? '더 연결' : '연결';
  $('bleT').textContent = [...links.map(l => `${l.name}: ${l.state}`), note].filter(Boolean).join('\n') || '존2만 시계가 꼭 필요합니다.'; ui();
}
// 같은 값을 두 기기가 보내면 먼저 보내던 기기를 쓰고, 그 기기가 조용해지면 다른 기기로 넘어간다
const owns = (key, l, at, t) => { if (watch[key] !== l && t - at < holdOf(watch[key])) return false; if (watch[key] !== l) watch.total = null; watch[key] = l; return true; };
async function connect(all) {
  if (!navigator.bluetooth) { linkUi(/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? '이 브라우저는 블루투스를 지원하지 않습니다. 아이폰에서는 Bluefy 앱으로 열어 주세요.' : '이 브라우저는 블루투스를 지원하지 않습니다. 크롬으로 열어 주세요.'); return; }
  let dev; try { dev = await navigator.bluetooth.requestDevice(all ? { acceptAllDevices: true, optionalServices: BLE } : { filters: BLE.map(x => ({ services: [x] })), optionalServices: BLE }); }
  catch { $('any').hidden = false; linkUi('기기를 고르지 않았습니다. 목록에 없으면 심박수 방송이 켜져 있는지 보고, 아래 버튼으로 찾아 보세요.'); return; }
  if (links.some(l => l.dev === dev)) { linkUi('이미 연결한 기기입니다.'); return; }
  const l = { dev, name: dev.name || '이름 없는 기기', state: '연결하는 중', run: false }; let live = true, retry = 0; links.push(l); linkUi();
  const listen = async (g, s, c, f) => { try { const ch = await (await g.getPrimaryService(s)).getCharacteristic(c); ch.addEventListener('characteristicvaluechanged', e => f(e.target.value)); await ch.startNotifications(); return true; } catch { return false; } };
  const join = async () => {
    const g = await dev.gatt.connect();
    const a = await listen(g, 'heart_rate', 'heart_rate_measurement', v => { const b = parseHeartRate(v), t = Date.now(); if (b > 0 && owns('beatBy', l, watch.beatAt, t)) { watch.beat = b; watch.beatAt = t; } });
    const b = await listen(g, 'running_speed_and_cadence', 'rsc_measurement', v => { const t = Date.now(); if (!owns('runBy', l, watch.runAt, t)) return; const r = parseRunning(v); Object.assign(watch, r, { runAt: t }); if (tr && !demo && S.mode === 'virtual') tr.watch(r.speed, r.total, t); });
    if (!a && !b) throw Error('none'); l.run = b; l.state = [a && '심박수', b && '페이스와 케이던스'].filter(Boolean).join(', ') + ' 받는 중'; linkUi();
  };
  const again = () => join().then(() => retry = 0).catch(() => { if (++retry < 60) setTimeout(again, 5000); else { l.state = '연결 끊김'; linkUi(); } });
  dev.addEventListener('gattserverdisconnected', () => { if (!live) return; l.state = '다시 잇는 중'; linkUi(); setTimeout(again, 1500); });
  try { await join(); $('any').hidden = true; }
  catch (e) { live = false; links.splice(links.indexOf(l), 1); try { dev.gatt.disconnect(); } catch {} $('any').hidden = false; linkUi(e.message === 'none' ? `${l.name}에서는 심박수나 페이스를 받을 수 없습니다. 시계라면 심박수 방송을 켜고 다시 연결해 주세요.` : `${l.name}에 연결하지 못했습니다. 다른 앱이 쓰고 있지 않은지 확인하고 다시 눌러 주세요.`); }
}

// 가민 시계 앱. 시계가 인터넷의 내 저장 공간에 최신 값 하나를 덮어쓰고, 이 화면은 그 값이 바뀔 때마다 받는다
let es = null; const okCode = c => /^https:\/\/[a-z0-9.-]+\.(firebasedatabase\.app|firebaseio\.com)\/live\/[A-Za-z0-9_-]{20,}$/.test(c) || /^http:\/\/localhost:\d+\/live\/[A-Za-z0-9_-]{20,}$/.test(c);
function cloud(code) {
  es?.close(); es = null; const old = links.findIndex(l => l.cloud); if (old >= 0) links.splice(old, 1);
  $('codeOff').hidden = !code; if (!code) { if (watch.runBy?.cloud) watch.state = null; linkUi(); return; }
  watch.state = null; const l = { cloud: true, name: '시계 앱', state: '시계에서 앱을 열어 주세요', run: true }; let seen; links.push(l); linkUi();
  const say = x => { if (l.state !== x) { l.state = x; linkUi(); } };
  es = new EventSource(code + '.json');
  es.addEventListener('put', e => {
    const m = JSON.parse(e.data), v = m.path === '/' ? m.data : null, first = seen === undefined; if (first) seen = v?.n ?? null;
    if (!v || first || v.n === seen) return; seen = v.n; const t = Date.now(); // 처음 받는 값은 지난번 것일 수 있어 쓰지 않는다
    if (v.l >= 60 && v.m > v.l && v.m <= 220 && String(S.zw) !== `${v.l},${v.m}`) { S.zw = [v.l, v.m]; ui(); } // 시계에 설정된 존2
    if (v.h > 0 && owns('beatBy', l, watch.beatAt, t)) { watch.beat = v.h; watch.beatAt = t; }
    if (owns('runBy', l, watch.runAt, t)) { const was = watch.state; Object.assign(watch, { speed: v.v || 0, total: v.d ?? null, cadence: v.c > 0 && v.c < 120 && v.v > 1.8 ? v.c * 2 : v.c || 0, // 한 발만 센 값이면 두 배
      state: v.s, more: v, runAt: t }); if (tr && !demo) { follow(t); if (tr && S.mode === 'virtual' && v.s === 1) tr.watch(watch.speed, watch.total, t); }
      if (v.s !== 1) wish = false; else if (was !== 1 && was !== 2 && !((v.d ?? 0) > 100)) launch(); ready(); } // 멈췄다가 이어 달리는 것은 새 출발이 아니다
    say(v.s === 1 ? '연결됨, 시계와 함께 달리는 중' : '연결됨, 시계에서 시작을 누르면 출발');
  });
  es.addEventListener('cancel', () => { es.close(); say('연결 코드가 맞지 않습니다'); }); es.onerror = () => { if (es?.readyState === 2) say('연결 코드가 맞지 않습니다'); };
}
for (const k of ['Help', 'Friend', 'Warm', 'Hr', 'Voice', 'Gear']) { $('r' + k).onclick = () => { $('p' + k).hidden = false; }; $('x' + k).onclick = $('o' + k).onclick = () => { $('p' + k).hidden = true; }; } // 한 줄을 누르면 아래에서 창이 올라온다
$('guide').hidden = !!get('heard', 0); $('howB').onclick = () => { $('guide').hidden = false; }; $('guideOk').onclick = $('guideX').onclick = () => { put('heard', 1); $('guide').hidden = true; }; // 처음 열 때 한 번만 저절로 뜬다
$('codeB').onclick = () => { const c = $('code').value.trim().replace(/\.json$/, ''); if (!okCode(c)) { $('codeT').textContent = '연결 코드를 다시 확인해 주세요.'; return; } $('codeT').textContent = '저장했습니다. 페이스는 휴대폰이 재고, 시작과 멈춤은 시계를 따릅니다.'; $('code').value = ''; try { localStorage.setItem('watchCode', c); } catch {} cloud(c); };
$('codeOff').onclick = () => { try { localStorage.removeItem('watchCode'); } catch {} S.mode = 'run'; S.zw = null; $('codeT').textContent = '연결을 지웠습니다.'; cloud(null); };
// 시계의 START 만으로 출발한다. 시계 앱이 시작을 기다리는 동안 소리와 위치를 미리 켜 둔다
let wish = false, opening = false, warned = false; const app = navigator.userAgent === 'friend-app', HINT = ['시계의 START를 누르면 바로 출발합니다.', '화면을 한 번 누른 뒤 시계의 START를 누르면 바로 출발합니다.', '시계가 출발했습니다. 화면을 한 번 누르면 함께 달립니다.'];
const heard = () => app || snd.ac?.state === 'running'; // 브라우저는 화면을 한 번 눌러야 소리를 낼 수 있다
function ready() {
  const on = (!tr || demo) && !opening && !!watch.runBy?.cloud && watch.state === 0 && Date.now() - watch.runAt < 60000;
  if (on && !snd.waiting) { if (S.mode === 'run' && gpsId === null && !warned) $('gps').onclick(); if (app && !demo) snd.open().catch(() => {}); if (!tr) awake(); }
  else if (!on && snd.waiting && !tr && !opening) lock?.release?.().catch(() => {});
  snd.waiting = on; const n = wish ? 2 : on ? heard() ? 0 : 1 : -1, old = $('startT').textContent; if (n >= 0 ? !old || HINT.includes(old) : HINT.includes(old)) $('startT').textContent = HINT[n] || '';
}
function launch() {
  if (tr && !demo || opening) return; if (S.mode === 'run' && gpsId === null) { if (warned) return; $('gps').onclick(); }
  if (heard()) { wish = false; begin(false); } else { wish = true; if (!tr) show('setup'); }
}
document.addEventListener('click', e => {
  if (wish) { wish = false; e.stopPropagation(); e.preventDefault(); begin(false); } else if (es && !app && !tr) { snd.open().catch(() => {}).then(ready); }
}, true);
// 시계의 시작, 일시정지, 저장을 따라간다. 페이스를 무엇으로 재든 똑같이 따른다. 웹, 아이폰, 안드로이드가 이 코드를 같이 쓴다
let auto = false, ran = false, night = false, cheer = 0, spoke = false;
function follow(t) {
  if (!tr || demo || !watch.runBy?.cloud || t - watch.runAt > 15000) return; const own = S.mode !== 'virtual'; // own: 휴대폰이 잰다. 시계를 한 번도 시작하지 않았으면 시계 없이 달리는 것으로 본다
  if (watch.state === 1) { ran = true; if (auto) { auto = false; tr.start(t); if (!own) tr.total = tr.held ?? null; snd.run(true); $('pause').textContent = '일시정지'; hum(); } }
  else if (tr.since !== null && (!own || ran)) { tr.pause(t); auto = true; snd.run(false); hum(); }
  if (auto) tr.held = watch.total;
  if (watch.state === 3 && ran) finish();
}
$('ble').onclick = () => connect(false); $('any').onclick = () => connect(true);
const gpsSay = (x, warn) => { $('gpsT').textContent = x; $('startT').textContent = warn ? x : ''; };
$('gps').onclick = () => {
  if (gpsId !== null) return; if (!navigator.geolocation) { gpsSay('이 브라우저는 위치를 지원하지 않습니다.', true); return; }
  gpsSay('위치를 찾는 중입니다.');
  gpsId = navigator.geolocation.watchPosition(p => {
    const c = p.coords; fix = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, speed: c.speed ?? null, alt: c.altitude ?? null, t: p.timestamp }; warned = false;
    if (tr && !demo && !watchRuns(Date.now())) tr.fix(fix); $('gps').textContent = '켜짐'; $('gpsT').textContent = `오차 약 ${Math.round(c.accuracy)} m`; if (!tr) ui();
  }, e => { if (e.code === 1) { navigator.geolocation.clearWatch(gpsId); gpsId = null; warned = true; gpsSay('위치 사용이 거부됐습니다. 휴대폰 설정에서 이 브라우저의 위치를 허용해 주세요.', true); ui(); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
};
$('mot').onclick = async () => {
  if (cad) return; try {
    if (typeof DeviceMotionEvent === 'undefined' || DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') throw 0;
    cad = new Cadence(); addEventListener('devicemotion', e => { const a = e.accelerationIncludingGravity; if (a && a.x !== null) cad.add(a.x, a.y, a.z, Date.now()); }); $('mot').textContent = '켜짐';
  } catch { cad = null; $('motT').textContent = '움직임 센서를 쓸 수 없습니다.'; }
};

const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden && tr) { awake(); snd.ac?.resume(); hum(); } });
// 달리기 전 상황(지난 기록, 약속, 시간)을 보고 친구를 정한다
function plan(isDemo) {
  const o = { goal: S.goal, soft: S.lead === 'soft', top: S.train === 'zone' ? S.top : null, cadence: S.cad, first: { pace: 'goal', build: 'goalup', int: 'goalrep', zone: 'goalzone' }[S.train], ...aim() }; if (isDemo) return { ...o, metres: 0, time: 0, least: 0, build: 0, reps: null, zone: null, duel: { on: S.duel === 'on', final: false, from: 50 } };
  const old = runs(), l = old.at(-1), since = l ? (Date.now() - l.at) / 36e5 : 0, h = new Date().getHours(), night = h >= 21 || h < 5, back = !!l && since > 240, mean = old.length ? old.reduce((a, r) => a + r.d, 0) / old.length : 0;
  const hard = !!l && since < 36 && old.length > 2 && l.d > mean * 1.4, y = tally(), on = S.duel === 'on' && !night && !back && !hard, vow = get('vow', null), kept = vow && vow.goal === S.goal && by() === 'dist' && S.train !== 'int' && vow.len === S.len && since > 6, past = S.train !== 'pace' ? null : S.with === 'me' ? lastRun() : S.with === 'rv' ? rival() : null, intro = [];
  if (past) intro.push({ say: S.with === 'me' ? 'ghost' : 'rival' }); else if (back) intro.push({ say: 'comeback' }); else if (kept) intro.push({ say: 'promise' }); if (hard && !past && !back) intro.push({ say: 'easyday' });
  if (night) intro.push({ say: 'night' }); else if (on && !past && S.train === 'pace' && y.w + y.l && intro.length < 2) { if (y.w && y.l && y.w < 10 && y.l < 10) intro.push({ say: 'month', then: [['wins', y.w - 1], ['losses', y.l - 1]] }); else intro.push({ say: y.last === 'l' ? 'revenge' : y.w > y.l ? 'scoreup' : y.w < y.l ? 'scoredown' : 'scoreeven' }); if (y.last === 'l' && intro.at(-1).say === 'month') intro.push({ say: 'revenge' }); }
  if (!intro.length && by() === 'free') intro.push({ say: 'free' });
  if (kept) put('vow', null);
  return { ...o, past: past && new Past(past), who: S.with === 'rv' ? 'rv' : 'me', back, night, intro, duel: { on: on && S.train === 'pace', final: on, edge: y.edge }, praise: () => facts()[0] };
}
const facts = () => { const t = Date.now(), odd = !!(bud.reps || bud.zone), a = runs(); return bud.log.facts({ ...(!bud.reps && bud.fin || { d: tr.distance(t), s: tr.elapsed(t) }), best: Math.max(0, ...a.map(r => r.d)), last: a.filter(r => !r.reps).at(-1) || null }).filter((k, i, l) => !odd || k === 'plong' || k === 'pbase').concat(odd ? ['pbase'] : []).slice(0, odd ? 1 : 9); };
const SKY = { pace: '#c5402a', build: '#15578f', int: '#d99c22', zone: '#2c7a4c' }; // 훈련마다 다른 트랙 색
const show = id => { for (const s of ['setup', 'run', 'done']) $(s).hidden = s !== id; window.toTop?.(); document.querySelector('[name=theme-color]').content = id === 'run' ? '#0b0807' : id === 'setup' ? SKY[S.train] : '#c5402a'; };
// 미리 듣기에서 골라 듣는 상황. 실제로는 몇 분 걸리는 일을 20초 남짓으로 줄여 들려준다. only: 그 방식에서만 생기는 일
// [초, 앞뒤 m] 를 이어서 움직이고, say 의 [초, 말, 번호] 를 말한다. hard: 친구가 힘든 정도. lift: 따라잡는 동안 발소리가 또렷해진다
const SCENES = {
  flow: { t: '몇 분을 줄여 들려줍니다. 옆에 붙어 있을수록 발소리가 깊어지고 숨소리는 잦아듭니다.', fast: 11, at: [[0, .7], [25, .7], [31, 7], [35, 7]], len: 37 },
  pass: { t: '앞서가는 친구를 따라잡아 제칩니다. 바람이 귀를 스치고, 친구는 등 뒤에서 버팁니다. 끝에는 다시 추월당합니다.', fast: 3, at: [[0, 14], [10, 1], [12, .6], [13, -.6], [21, -5], [23, -5], [29, -.8], [31, .6], [35, 5]], hard: s => s > 22 && s < 32 ? .9 : .2, len: 37 },
  build: { t: '빌드업을 줄여서 들려줍니다. 말없이 발소리가 앞으로 나가고, 따라붙으면 다시 옆에서 들립니다.', at: [[0, .7], [4, .7], [8, 4], [12, .7], [15, .7], [19, 6], [24, .7]], hard: s => Math.min(.8, s / 28), say: [[.3, 'goalup', 0]], len: 27 },
  reps: { t: '인터벌을 줄여서 들려줍니다. 친구가 치고 나가고, 쉴 때는 돌아와 옆에서 숨을 고릅니다.', at: [[0, .7], [9, .7], [14, 7], [19, 4], [22, 5], [25, .7], [34, .7], [39, 7]], hard: s => s > 9 && s < 22 || s > 34 ? 1 : s < 22 ? 0 : Math.max(0, .9 - (s - 22) / 10), say: [[.3, 'goalrep', 0], [7, 'repgo', 0], [22, 'represt', 0], [32, 'replast', 0]], len: 40 },
  zone: { t: '존2를 줄여서 들려줍니다. 심박수가 맞으면 친구가 옆에, 넘으면 오른쪽 뒤에, 낮아지면 앞에 있습니다.', at: [[0, .7], [8, .7], [10, -2.2], [13, -2.2], [16, -6], [22, -7], [27, .7], [33, .7], [37, 8], [42, 9], [47, .7], [51, .7]], hard: s => s < 8 || s > 24 ? .12 : s < 14 ? .5 : 1, say: [[.3, 'goalzone', 0], [10, 'zup', 0], [17, 'zover', 0], [29, 'zin', 0], [37.5, 'zunder', 0]], len: 51 },
  next: { only: 'hard', t: '친구를 놓쳤습니다. 다른 러너가 오른쪽 뒤에서 와서 나를 앞지릅니다. 그 사람을 따라가 보세요.', at: [[0, 34], [30, 52], [40, 56]], on: [2, 34], near: [[0, -14], [6, -14], [15, -1.4], [18, .6], [25, 5], [34, 6]], say: [[1, 'drift', 0], [28, 'dist', 0]], hail: [12.4, 350], len: 40 },
  side: { t: '바로 옆에서 뜁니다. 숨소리가 들립니다. 잘 맞춰 뛰면 말하지 않습니다.', at: [[0, .7], [6, 1.3], [12, -.3], [20, .7]] },
  back: { t: '조금씩 벌어집니다. 숨소리가 사라지고 발소리만 멀어집니다.', at: [[0, .7], [4, 1], [20, 20]] },
  far: { only: 'hard', t: '30 m를 넘으면 말을 걸고, 50 m가 되면 거리를 외쳐 알려 줍니다.', at: [[0, 24], [6, 36], [15, 50], [22, 58]], say: [[7, 'drift'], [15, 'dist', 0]] },
  away: { only: 'hard', t: '아주 멀어졌습니다. 외치는 목소리가 작고 얇게 들립니다.', at: [[0, 95], [2, 100], [14, 170], [22, 200], [26, 205]], say: [[2, 'dist', 1], [21, 'dist', 3]] },
  catch: { only: 'hard', lift: true, t: '따라잡는 중입니다. 발소리가 점점 또렷해지고, 가까워지면 평소 목소리로 돌아옵니다.', at: [[0, 62], [8, 44], [16, 24], [25, 1]], say: [[7, 'closer'], [16, 'seen'], [25, 'caught']], len: 29 },
  lure: { only: 'soft', t: '내가 느려지면 말없이 반걸음 앞에서 끌고, 속도가 돌아오면 다시 옆으로 옵니다.', at: [[0, .7], [5, .7], [9, 2.8], [16, 2.8], [21, .7], [24, .7]] },
  wait: { only: 'soft', t: '많이 뒤처지면 돌아와서 옆에서 이끌어 줍니다.', at: [[0, 18], [10, 2], [24, 2]], say: [[8, 'wait'], [15, 'pull'], [22, 'up']], len: 26 },
  hunt: { t: '내가 앞섰습니다. 친구가 등 뒤에서 거친 숨으로 따라붙고, 나란히 서면 숨이 가라앉습니다.', at: [[0, -24], [16, -4], [20, -.5], [26, .5]], hard: s => s < 19 ? 1 : 0, say: [[17, 'chase']] },
  duel: { t: '1분 승부를 줄여서 들려줍니다. 친구 숨이 가빠지고 앞서거니 뒤서거니 합니다.', at: [[0, .7], [6, 1], [12, 3], [18, 1], [24, -2]], hard: s => s > 5 && s < 24 ? 1 : .3, say: [[0, 'duel'], [5, 'go'], [24, 'win']], len: 28 },
  hard: { t: '오르막이나 후반입니다. 나란히 뛰지만 친구 숨도 가빠집니다.', at: [[0, .7], [10, .2], [20, .9]], hard: s => Math.min(1, s / 6) },
  end: { t: '마지막 500 m 결승선 승부입니다.', at: [[0, .7], [8, 2], [16, 1.5], [22, -2]], hard: s => s < 23 ? .9 : .4, say: [[0, 'last'], [9, 'sprint'], [22, 'finwin']], len: 27 },
};
let scene = null;
const pathAt = (a, s) => { let i = a.findIndex(x => x[0] > s); if (i < 0) return a.at(-1)[1]; if (!i) return a[0][1]; const [p, x] = a[i - 1], [q, y] = a[i]; return x + (y - x) * (s - p) / (q - p); };
function pick(k) { document.querySelectorAll('#scenes button').forEach(b => { b.hidden = !!SCENES[b.dataset.s]?.only && SCENES[b.dataset.s].only !== S.lead; b.setAttribute('aria-pressed', b.dataset.s === k); }); }
$('scenes').onclick = e => { const k = e.target.closest('button')?.dataset.s; if (!k || !tr || !demo) return; if (k === 'all') begin(true); else playScene(k); };
function playScene(k) {
  pick(k); const c = SCENES[k], t = Date.now(), heard = new Behind();
  scene = { ...c, s: 0, i: 0, who: new Next(), len: c.len || c.at.at(-1)[0] + 3, heard, off: false }; if (tr.since === null) { tr.start(t); $('pause').textContent = '일시정지'; }
  feel = new Feel(); snd.hush(); snd.strict = S.lead !== 'soft'; snd.effort = 0; snd.firm = false; snd.cad = S.cad; gap = snd.gap = c.at[0][1]; snd.heard = null; $('say').textContent = ''; $('run').classList.toggle('race', false); snd.run(true); tick();
}
// 거리를 소리의 느낌으로 바꿔 넘긴다. old: 비교해 들을 때의 예전 소리
let whose = false; // 가까이에서 들리는 사람이 친구가 아닌지
function sense(dt, o, n) { if (n.body !== whose) { whose = n.body; feel = new Feel(); } const g = whose ? n.gap : gap; const see = scene || o.run === false ? g : feel.ahead(dt, g, g + tr.distance(prev), tr.quick); snd.level = n.level; snd.other = whose; snd.far = gap; feel.step(dt, see, { ...o, raw: g }); snd.gap = feel.at; snd.warm = feel.warm; snd.calm = feel.calm; snd.brush = feel.pass; snd.hunt = feel.hunt; snd.win = feel.win; }
// 완료 화면의 그림: 노란 선은 끝까지 고른 친구, 흰 선은 나. 위쪽이 앞이다
let trail = [];
function raceMap(g, d, who) {
  const n = g.length - 1, lead = Math.max(0, ...g.map(v => -v)), lag = Math.max(0, ...g), unit = 92 / Math.max(10, lead + lag), F = 24 + lead * unit, H = Math.max(F + lag * unit, F + 20) + 52, X = i => 22 + 296 * i / n, Y = v => F + v * unit, pts = g.map((v, i) => [X(i), Y(v)]);
  let line = `M${pts[0].map(v => v.toFixed(1))}`; for (let i = 1; i <= n; i++) { const o = pts[Math.max(0, i - 2)], [a, b] = pts[i - 1], [x, y] = pts[i], q = pts[Math.min(n, i + 1)]; line += 'C' + [a + (x - o[0]) / 6, b + (y - o[1]) / 6, x - (q[0] - a) / 6, y - (q[1] - b) / 6, x, y].map(v => v.toFixed(1)).join(' '); }
  const k = g.reduce((m, v, i) => Math.abs(v) > Math.abs(g[m]) ? i : m, 0), far = Math.round(Math.abs(g[k])), end = Y(g[n]), up = g[n] <= 0, side = (v, a) => v < 60 ? 'start' : v > 270 ? 'end' : a;
  const mark = far >= 3 && k < n - n / 6 ? `<circle cx="${X(k).toFixed(1)}" cy="${Y(g[k]).toFixed(1)}" r="4" fill="#fff6ee"/><text x="${X(k).toFixed(1)}" y="${(Y(g[k]) + (g[k] > 0 ? 24 : -11)).toFixed(1)}" text-anchor="${side(X(k), 'middle')}">${far} m</text>` : '';
  const me = up ? Math.min(end, F - 12) : Math.max(end, F + 12);
  return `<svg viewBox="0 0 390 ${H.toFixed(0)}" role="img" aria-label="${who}와의 거리. 가장 멀 때 ${far} m"><path d="${line}L${X(n)} ${F}L${X(0)} ${F}Z" fill="#15110f" opacity=".26"/><path d="M0 ${F}H318" stroke="#ffd24a" stroke-width="4"/><path d="M0 ${Y(g[0]).toFixed(1)}H22" stroke="#fff6ee" stroke-width="4"/><path d="${line}" fill="none" stroke="#fff6ee" stroke-width="4" stroke-linejoin="round"/>${mark}<circle cx="318" cy="${F}" r="8" fill="#ffd24a"/><circle cx="318" cy="${end.toFixed(1)}" r="8" fill="#fff6ee"/><text class="n" x="332" y="${F + (up ? 11 : 0)}" fill="#ffd24a">${who}</text><text class="n" x="332" y="${(me + 5).toFixed(1)}">나</text><text class="k" x="22" y="${H - 10}">출발</text><text class="k" x="318" y="${H - 10}" text-anchor="end">${(d / 1000).toFixed(2)} km</text></svg>`;
}
const hail = sec => { const s = snd.hail(sec); $('say').textContent = `러너: ${s || pace(sec) + ' 페이스'}`; };
function play(dt) {
  const c = scene; if (c.off) return; c.s += dt; gap = pathAt(c.at, c.s); const n = c.who; if (c.on) { n.on = c.s > c.on[0] && c.s < c.on[1]; n.gap = pathAt(c.near, c.s); n.phase = n.gap < 4 ? 'come' : 'run'; n.fade(dt); } sense(dt, { busy: !!c.hard, fast: c.fast || 1 }, n); if (c.lift) c.heard.lift = Math.max(0, (c.at[0][1] - gap) / 10); snd.heard = n.body ? Math.abs(n.gap) : c.heard.heard(gap); const to = n.body ? n.effort : c.hard?.(c.s) || 0; snd.effort += (to - snd.effort) * (1 - Math.exp(-dt / 2));
  const l = c.say?.[c.i]; if (l && c.s >= l[0]) { c.i++; $('say').textContent = snd.say(l[1], null, null, l[2]); }
  if (c.hail && !c.hailed && c.s >= c.hail[0]) { c.hailed = true; n.sec = c.hail[1]; hail(n.sec); }
  if (c.s > c.len) { c.off = true; snd.run(false); }
}
// 휴대폰 위치로 달릴 때만 이어폰 버튼으로 멈추고 잇는다. 시계를 연결하면 시계의 일시정지를 따른다.
// 버튼은 소리를 트는 페이지에만 오므로 들리지 않는 소리를 틀어 둔다. 기기마다 '재생'과 '멈춤'을 다르게 보내서 둘 다 번갈아 누르기로 본다
const keys = navigator.mediaSession; let still = null, handy = false, pressed = 0;
const press = () => { const t = Date.now(); if (!tr || demo || !handy || t - pressed < 600) return; pressed = t; $('pause').onclick(); };
const hum = () => { if (handy) { still.play().catch(() => {}); keys.playbackState = tr && tr.since === null ? 'paused' : 'playing'; } };
function hand(on) {
  if (!keys || on === handy) return; handy = on; if (on && !still) { still = new Audio('still.mp3'); still.loop = true; }
  for (const k of ['play', 'pause']) keys.setActionHandler(k, on ? press : null);
  if (on) { if (window.MediaMetadata) keys.metadata = new MediaMetadata({ title: '같이 뛰는 친구' }); hum(); } else { still.pause(); keys.playbackState = 'none'; }
}
async function begin(isDemo) {
  if (opening) return; opening = true; try { await start(isDemo); } finally { opening = false; ready(); }
}
async function start(isDemo) {
  const b = $(isDemo ? 'demo' : 'start'), old = b.textContent; b.textContent = '소리 준비 중'; b.disabled = true; snd.stopPass(); tr = null; hand(!isDemo && S.mode === 'run');
  try { await snd.open(); } catch { hand(false); b.textContent = '소리를 받지 못했습니다. 다시 누르세요'; b.disabled = false; return; }
  b.textContent = old; b.disabled = false; const t = Date.now(); demo = isDemo; tr = new Tracker(S.goal); tr.start(t); const o = plan(isDemo); bud = new Buddy(o); if (isDemo) bud.set = true; night = !!o.night; snd.quiet = night; snd.strict = S.lead !== 'soft' || !!o.past; clearTimeout(cheer); snd.bags = {}; prev = t; gap = 2; feel = new Feel(); snd.warm = snd.calm = snd.brush = snd.hunt = snd.win = 0; $('run').classList.toggle('demo', isDemo); beats = beatN = 0; trail = []; auto = ran = false;
  if (!demo && !watchRuns(t) && fix && t - fix.t < 3000) tr.fix({ ...fix, t });
  $('say').textContent = ''; $('dotF').textContent = o.past && o.who === 'me' ? '지난번' : '친구'; $('pause').textContent = '일시정지'; $('tired').disabled = false; $('tired').hidden = !!bud.zone; $('wrap').hidden = isDemo || S.train === 'zone' || by() !== 'free' && by() !== 'time'; $('tiredT').textContent = '오늘 힘들어'; $('end').textContent = '종료'; endAsk = 0; scene = null; $('scenes').hidden = !isDemo; $('mood').hidden = isDemo; if (isDemo) pick('all'); show('run'); snd.run(true); awake(); tick();
}
$('start').onclick = () => { if (S.train === 'zone' && beatNow(Date.now()) === null) { if (!links.length) $('rGear').onclick(); } else if (S.mode === 'run' && gpsId === null && !watchRuns(Date.now())) { $('gps').onclick(); ui(); } else begin(false); }; $('demo').onclick = async () => { await begin(true); if (tr && demo && S.train !== 'pace') playScene({ int: 'reps', build: 'build', zone: 'zone' }[S.train]); };

function tick() {
  if (!tr) return; follow(Date.now()); if (!tr) return; const t = Date.now(), dt = Math.max(0, (t - prev) / 1000); prev = t; const going = tr.since !== null, el = tr.elapsed(t);
  const chase = demo && !scene && !bud.friend.soft && !bud.past && el < 76; // 봐주지 않기의 미리 듣기: 뒤처졌다가 따라잡는다
  if (demo && going) { demoV = 1000 / S.goal * (bud.duel.racing ? bud.duel.ref * S.goal / 1000 * (1 + bud.duel.edge + .02 * Math.sin(el / 7)) : bud.duel.phase ? 1 : 1 + .3 * Math.sin(el / 9 - 1.2)); // 미리 듣기에서도 승부를 들려준다
    if (chase) { if (el > 6 && el < 8 && bud.friend.d - tr.distance(t) < 30) bud.friend.d = tr.distance(t) + 36; demoV = 1000 / S.goal * (el < 6 ? 1 : el < 32 ? .75 : gap > 1 ? 1.5 : 1); }
    if (!tr.last || t - tr.last.t >= 990) tr.watch(demoV, null, t); }
  const fr = bud.friend, beat = chase ? 150 : demo ? Math.round(150 + 18 * Math.sin(el / 20)) : beatNow(t), c = demo ? 172 : watch.cadence > 0 && t - watch.runAt < holdOf(watch.runBy) ? watch.cadence : cad?.value(t) ?? null, mine = tr.distance(t);
  if (going && scene) play(dt);
  else if (going) {
    const live = !!tr.last && t - tr.last.t < (watchRuns(t) ? 5000 : 4000), up = watchRuns(t) && !demo ? watch.more?.a : tr.alt;
    const k = bud.tick(el, dt, { mine, speed: tr.speed, live, beat, cadence: c, height: up ?? null, blind: !demo && !!watch.runBy?.cloud && watchRuns(t) && up == null }); gap = bud.gap; sense(dt, { run: bud.mode === 'run', busy: bud.effort > .45 || !!bud.duel.phase || bud.reps?.phase === 'go' || bud.reps?.phase === 'cue' }, bud.next); snd.heard = bud.next.body ? Math.abs(bud.next.gap) : bud.heard; if (bud.beat && !bud.fin) { beats += bud.beat; beatN++; } if (!demo && bud.mode !== 'lost' && !bud.fin && mine >= trail.length * 100) trail.push(bud.waits ? bud.friend.d - mine : gap);
    snd.cad = bud.cad; snd.effort = bud.next.body ? bud.next.effort : bud.effort; snd.firm = bud.firm > 0;
    if (k) { $('say').textContent = snd.say(k.say, k.pace, k.then, k.pick); if (/^p[a-z]/.test(k.say) && PRAISE[k.say]) spoke = true; }
    const n = bud.next; if (n.call && !k && !snd.talking) { hail(n.call); n.call = 0; bud.talker.last = el; bud.behind.hold(); } // 친구가 말하는 중이면 끝난 뒤에 말한다
  }
  if (bud.metres) $('wrap').hidden = true;
  const w = watch.runBy?.cloud && t - watch.runAt < 15000 && !demo ? watch.more : null, more = w ? [['상승 m', w.u], ['파워 W', w.w], ['칼로리', w.k]].filter(x => x[1] != null).map(x => [x[0], Math.round(x[1])]) : [];
  $('nums').innerHTML = [['페이스', pace(tr.pace())], ['거리 km', (mine / 1000).toFixed(2)], ['시간', clock(el)], ['심박수', beat ?? '-'], ['평균 페이스', pace(tr.average(t))], ['케이던스', c || '-'], ...more].map(x => `<div>${x[0]}<b>${x[1]}</b></div>`).join('');
  const put = (dot, gap) => { const u = Math.max(0, Math.min(1, (gap - 1) / 2)); dot.left = (60 + 24 * (1 - u * u * (3 - 2 * u))).toFixed(1) + '%'; dot.top = (gap > 0 ? 62 - 52 * (1 - Math.exp(-gap / 14)) : 62 + 28 * (1 - Math.exp(gap / 10))).toFixed(1) + '%'; }, nx = scene ? scene.who : bud.next; put($('dotF').style, whose ? gap : feel.at); $('dotN').hidden = !nx.on; if (nx.on) put($('dotN').style, whose ? feel.at : nx.gap); // 위쪽이 앞. 소리와 같이 앞서면 정면, 뒤지면 오른쪽 뒤에 있다
  $('run').classList.toggle('race', !scene && (bud.duel.racing || bud.reps?.phase === 'go'));
  $('lane').setAttribute('data-v', going && !scene?.off ? (scene ? 3 : Math.min(6, tr.speed)).toFixed(1) : '0'); // 바닥이 흐르는 빠르기. 그림은 dial.js 가 움직인다
  const a = Math.abs(gap); $('where').textContent = bud.zone && !scene ? zoneAt(bud.zone) : a < 1.5 ? '바로 옆' : (gap > 0 ? '앞 ' : '뒤 ') + Math.round(a) + ' m';
  const Z = bud.zone && !scene ? bud.zone : null, R = bud.reps, togo = x => Math.max(0, Math.ceil((x - mine + R.from) / 10) * 10);
  const drill = !R || R.phase === 'end' ? '' : R.phase === 'warm' ? R.warm ? `몸풀기 ${togo(R.warm)} m 남음` : '곧 출발합니다' : R.phase === 'cue' ? '출발' : R.phase === 'go' ? `${R.i} / ${R.n}번, ${togo(R.dist)} m 남음` : R.phase === 'cool' ? `마무리 ${togo(R.cool)} m 남음` : `쉬기 ${R.pause ? `${Math.max(0, Math.ceil(R.pause - el + R.at))}초` : `${togo(R.rest)} m`}, ${R.left}번 남음`;
  $('msg').textContent = auto ? ran ? '시계가 멈춰 있습니다' : '시계에서 시작을 누르면 함께 출발합니다' : !going ? handy ? '멈춤. 이어폰 버튼을 누르면 이어집니다' : '멈춤' : scene ? scene.off ? '끝났습니다. 한 번 더 누르면 다시 들려줍니다.' : scene.t : demo ? '상황을 골라 들을 수 있습니다'  : Z?.over ? '다 했습니다. 천천히 풀어 주세요.' : Z && beat !== null ? `${Math.ceil((Z.time - el) / 60)}분 남음, 존2에서 ${Math.floor(Z.inside / 60)}분` : !tr.last || t - tr.last.t > (watchRuns(t) ? 15000 : 6000) ? '거리 신호를 기다리는 중' : watch.beat !== null && beat === null ? '심박수 신호가 끊겼습니다' : Z ? `${Math.ceil((Z.time - el) / 60)}분 남음` : drill ? drill : bud.duel.racing ? bud.duel.phase === 'sprint' ? '결승선 승부' : `승부 ${Math.max(0, Math.ceil(DUEL.len - el + bud.duel.at))}초` : bud.metres && mine > bud.metres ? `보너스 ${((mine - bud.metres) / 1000).toFixed(2)} km` : bud.open && bud.metres ? `마무리까지 ${Math.ceil((bud.metres - mine) / 10) * 10} m` : bud.tired ? '편하게 달리는 중' : R ? '다 했습니다. 천천히 풀어 주세요.' : bud.mode === 'stop' ? '잠깐 멈춤' : bud.mode === 'walk' ? '같이 걷는 중' : !bud.past && fr.goal !== S.goal ? `지금 목표 ${pace(fr.goal)}` : bud.waits ? '친구가 결승선에서 기다립니다' : nx.on ? nx.phase === 'come' ? '뒤에서 다른 러너가 옵니다' : `앞 러너 ${pace(nx.sec)} 페이스, ${Math.max(0, Math.round(nx.gap))} m 앞` : '';
}
// 존2에서는 거리가 아니라 심박수가 얼마나 벗어났는지 보여 준다
const zoneAt = z => { const n = Math.max(1, Math.round(z.far || 0)); return z.by === 'p' ? z.kind === 'over' ? '조금 빠름' : '조금 느림' : z.kind === 'over' ? `존${z.far > z.hi - z.lo ? 4 : 3} +${n}` : z.kind === 'under' ? `존1 -${n}` : z.kind === 'rise' ? '오르는 중' : z.h === null || z.h < z.lo ? '바로 옆' : '존2'; };
setInterval(tick, 250);
$('pause').onclick = () => { const t = Date.now(); if (auto && t - watch.runAt < 15000) return; auto = false; if (tr.since === null) { tr.start(t); snd.run(!scene?.off); $('pause').textContent = '일시정지'; } else { tr.pause(t); snd.run(false); $('pause').textContent = '계속 달리기'; } hum(); };
$('end').onclick = () => {
  if (scene) { scene = tr = null; demo = false; snd.run(false); lock?.release?.().catch(() => {}); show('setup'); return ui(); }
  const t = Date.now(), el = tr.elapsed(t), mine = tr.distance(t);
  if (!demo && tr.since !== null && bud.mayAsk(el, mine)) { bud.asked = mine; bud.queue = null; bud.talker.last = el; $('say').textContent = snd.say('more'); $('end').textContent = '그래도 종료'; endAsk = t + 7000; setTimeout(() => $('end').textContent = '종료', 10000); return; } // 한 번만 권하고, 다시 누르면 바로 끝낸다
  if (t - endAsk > 3000) { endAsk = t; $('end').textContent = '한 번 더'; setTimeout(() => $('end').textContent = '종료', 3000); return; }
  finish();
};
$('wrap').onclick = () => { if (tr && bud.wrap(tr.distance(Date.now()))) $('wrap').hidden = true; };
$('tired').onclick = () => { if (!tr) return; const t = Date.now(); bud.ease(tr.distance(t)); snd.strict = false; snd.bags = {}; bud.talker.last = tr.elapsed(t); $('say').textContent = snd.say('tired'); $('tired').disabled = true; $('tiredT').textContent = '편하게 가는 중'; };
let done = null;
function finish() {
  hand(false); const t = Date.now(); if (tr.since !== null) tr.pause(t); snd.run(false); const F = !bud.reps && bud.fin, all = tr.distance(t), d = F ? F.d : all, s = F ? F.s : tr.elapsed(t); // 완주했으면 결승선을 지난 순간의 기록을 남긴다. 그 뒤에 움직인 거리는 보너스로만 보여 준다
  const ok = !demo && d >= 500 && s > 60, f = ok ? facts() : [], du = bud.duel, y = tally(), end = bud.doneGap ?? gap, who = bud.past ? S.with === 'me' ? '지난번의 나' : rival()?.n || '친한 친구' : '친구'; done = ok ? { at: t, d: Math.round(d), s: Math.round(s), h: beatN ? Math.round(beats / beatN) : null, top: S.top, p: bud.log.p.slice(), ...(bud.reps || bud.zone ? { reps: 1 } : {}) } : null;
  if (!demo && (du.won || du.lost)) put('duel', { m: y.m, w: y.w + du.won, l: y.l + du.lost, edge: du.edge, last: du.last });
  const up = demo ? null : bud.heart.learned(); if (up) S.top = up;
  if (ok) { put('runs', [...runs(), done].slice(-20)); if (!spoke) cheer = setTimeout(() => snd.say(f[0]), 700); } spoke = false;
  $('total').textContent = (d / 1000).toFixed(2) + ' km'; $('dotF').textContent = '친구'; $('praise').textContent = ''; for (const k of f.slice(0, 3)) { const e = document.createElement('p'); e.className = 'praise'; e.textContent = PRAISE[k]; $('praise').append(e); }
  const Z = bud.zone, R = bud.reps?.done, same = R?.filter(r => r.gap < 3).length; $('vow').hidden = $('vow').previousElementSibling.hidden = !ok || !!R || !!Z; $('shareBox').hidden = !ok || !!Z || done.p.length < 5; $('shareT').textContent = ''; const to = ok && !R && !Z && !bud.past && !bud.build && !bud.tired && d >= 1000 ? nextGoal(S.goal, s / d * 1000) : null; $('vowT').textContent = to ? `오늘 속도라면 다음 목표는 1km에 ${pace(to)} 정도가 알맞습니다.` : ''; $('me').value = get('name', '');
  $('res').textContent = R && d >= 50 ? !R.length ? '빠르게 뛰기 전에 끝냈습니다.' : same === R.length ? `${R.length}번 모두 친구와 같이 들어왔습니다.` : `${R.length}번 중 ${same}번 친구와 같이 들어왔습니다.` : Z ? Z.known > 60 ? `${Math.round(Z.known / 60)}분 중 ${Math.round(Z.inside / 60)}분을 존2에서 달렸습니다.` : '심박수를 충분히 받지 못했습니다.' : d < 50 ? '기록할 만큼 달리지 않았습니다.' : end > 1.5 ? `${who}${/나$|친구$/.test(who) ? '가' : ' 님이'} ${Math.round(end)} m 앞에서 끝났습니다.` : end < -1.5 ? `${who}${/나$|친구$/.test(who) ? '' : ' 님'}보다 ${Math.round(-end)} m 앞서 끝냈습니다.` : '나란히 끝냈습니다.';
  $('sum').innerHTML = [['시간', clock(s)], ['평균 페이스', pace(d > 50 ? s / d * 1000 : null)], ['평균 심박수', beatN ? Math.round(beats / beatN) : '-'], ...(up ? [['내 최대 심박수', `${up}로 올림`]] : []), ...(R ? [['빠르게 목표', pace(S.goal)], ...R.map((r, i) => [`${i + 1}번째 ${r.m >= 1000 ? +(r.m / 1000).toFixed(1) + ' km' : Math.round(r.m / 10) * 10 + ' m'}`, pace(r.s / r.m * 1000)])] : bud.past ? [] : Z ? [['존2 범위', `${Z.lo}-${Z.hi}`]] : bud.build ? [['빌드업', `${pace(buildPace(S.goal, bud.build, bud.metres, 0))} → ${pace(S.goal)}`]] : [['목표 페이스', bud.friend.goal !== S.goal ? `${pace(S.goal)} → ${pace(bud.friend.goal)}` : pace(S.goal)]]), ...(bud.least ? [['오늘 약속', d >= bud.metres ? `${bud.metres / 1000} km 도전 성공` : d >= bud.least ? `${bud.least / 1000} km 성공` : `${bud.least / 1000} km`]] : []), ...(F && all > d + 50 ? [['보너스', ((all - d) / 1000).toFixed(2) + ' km']] : []), ...(du.won || du.lost ? [['오늘 승부', `${du.won}승 ${du.lost}패`], ...(demo ? [] : [['이번 달 전적', `${y.w + du.won}승 ${y.l + du.lost}패`]])] : [])].map(r => `<div class="line"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
  const map = ok && !bud.reps && !Z && trail.length >= 5; $('race').hidden = !map; $('race').innerHTML = map ? raceMap([...trail, end], d, bud.past ? '상대' : '친구') : '';
  tr = null; demo = false; lock?.release?.().catch(() => {}); show('done');
}
$('vow').onclick = e => {
  const w = e.target.closest('button')?.dataset.w; if (!w || !done) return; const len = S.by === 'dist' ? S.len : Math.max(.5, Math.round(done.d / 500) / 2);
  if (w === 'none') { put('vow', null); $('vowT').textContent = '다음에 정하면 됩니다.'; return; }
  done.base ||= { goal: S.goal, len }; const b = done.base, v = { len: w === 'far' ? Math.min(100, b.len + .5) : b.len, goal: w === 'fast' ? Math.max(180, b.goal - 5) : b.goal };
  S.by = 'dist'; S.len = v.len; S.goal = v.goal; put('friend', S); put('vow', v); $('vowT').textContent = `약속했습니다. 다음에는 ${v.len} km, 1km에 ${pace(v.goal)}입니다.`;
};
$('share').onclick = async () => {
  if (!done) return; const n = $('me').value.trim(); put('name', n); const url = location.origin + location.pathname + '#r=' + Share.pack({ ...done, n });
  try { if (navigator.share) { await navigator.share({ title: '같이 뛰는 친구', text: `내 기록과 겨뤄 볼래? ${about(done)}`, url }); $('shareT').textContent = '보냈습니다.'; } else { await navigator.clipboard.writeText(url); $('shareT').textContent = '링크를 복사했습니다. 메신저에 붙여 넣어 주세요.'; } }
  catch (e) { if (e.name !== 'AbortError') $('shareT').textContent = url; }
};
// 친한 친구가 보낸 기록 링크를 열었을 때
function receive() {
  if (!location.hash.startsWith('#r=') || tr) return; const v = Share.open(location.hash.slice(3)); history.replaceState(null, '', location.pathname); $('hello').hidden = false;
  if (!v) { $('hello').textContent = '기록 링크를 읽지 못했습니다. 다시 보내 달라고 해 주세요.'; return; }
  put('rival', v); train('pace'); S.with = 'rv'; $('hello').textContent = `${v.n || '친구'}의 기록을 받았습니다. ${about(v)}. 함께 달려 보세요.`; show('setup'); ui();
}
addEventListener('hashchange', receive);
$('home').onclick = () => { show('setup'); ui(); };
let hold = 0; $('lockB').onclick = () => $('lock').hidden = false;
$('lock').onpointerdown = () => { clearTimeout(hold); hold = setTimeout(() => $('lock').hidden = true, 2000); }; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('lock').addEventListener(e, () => clearTimeout(hold));
$('lock').oncontextmenu = e => e.preventDefault();
try { const h = decodeURIComponent(location.hash.slice(3)); if (location.hash.startsWith('#w=') && okCode(h)) { localStorage.setItem('watchCode', h); history.replaceState(null, '', location.pathname); } const c = localStorage.getItem('watchCode'); if (c && okCode(c)) cloud(c); } catch {}
receive(); setInterval(() => { if (!tr && !$('setup').hidden && S.mode === 'virtual') ui(); ready(); }, 2000); ui();
}
