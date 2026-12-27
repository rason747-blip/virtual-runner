{
const $ = i => document.getElementById(i), snd = new FriendSound();
const pace = s => { if (s === null || s > 1800) return '-'; s = Math.round(s); return Math.floor(s / 60) + "'" + String(s % 60).padStart(2, '0') + '"'; };
const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const S = { goal: 330, len: 5, max: 165, mode: 'run', lead: 'soft', voice: 'f', ear: 'both' };
try { Object.assign(S, JSON.parse(localStorage.getItem('friend') || '{}')); } catch {}
let tr = null, bud = null, cad = null, fix = null, gpsId = null, demo = false, demoV = 0, lock = null, prev = 0, gap = 0, endAsk = 0, beats = 0, beatN = 0;
const watch = { beat: null, beatAt: 0, speed: null, cadence: null, total: null, runAt: 0, state: null, more: null }; // 시계나 센서가 보낸 마지막 값
const links = []; // 연결한 기기들. 시계와 심박 벨트처럼 여러 대를 함께 쓸 수 있다
const holdOf = l => l?.cloud ? 15000 : 6000; // 인터넷을 거치는 시계 앱은 늦게 올 수 있어 더 기다린다
const beatNow = t => watch.beat !== null && t - watch.beatAt < holdOf(watch.beatBy) + 2000 ? watch.beat : null, watchRuns = t => S.mode === 'virtual' && watch.speed !== null && t - watch.runAt < holdOf(watch.runBy);

function ui() {
  $('goal').textContent = pace(S.goal); $('len').textContent = S.len ? S.len + ' km' : '자유'; $('max').textContent = S.max;
  document.querySelectorAll('[data-k] button').forEach(b => b.setAttribute('aria-pressed', S[b.parentNode.dataset.k] === b.dataset.v));
  const paced = links.some(l => l.run);
  $('modeT').textContent = S.mode === 'run' ? '거리와 페이스를 휴대폰 위치로 잽니다. 야외에서 추천합니다. 시계가 없어도 됩니다.' : links.length && !paced ? '연결한 기기는 페이스를 보내지 않습니다. 휴대폰 위치를 골라 주세요.' : '페이스를 보내는 시계나 발 센서가 있을 때 고르세요. 러닝머신에서도 쓸 수 있습니다. 신호가 끊기면 휴대폰 위치로 잽니다.';
  $('leadT').textContent = S.lead === 'soft' ? '많이 뒤처지면 친구가 돌아와 이끌어 줍니다. 그래도 힘들면 말로 알리고 목표를 조금 낮춥니다.' : '친구가 목표 페이스를 끝까지 그대로 지킵니다.';
  const t = Date.now(), ok = fix && fix.acc <= RUN.maxAcc || watchRuns(t); $('start').disabled = !ok; $('start').textContent = ok ? '같이 달리기' : S.mode === 'run' ? '휴대폰 위치를 켜 주세요' : paced ? '페이스 신호를 기다리는 중' : '페이스를 보내는 기기를 연결해 주세요';
  snd.goal = S.goal; if (snd.bags.start) snd.bags.start = null; snd.voice = S.voice; snd.ear = S.ear; snd.route(); try { localStorage.setItem('friend', JSON.stringify(S)); } catch {}
}
$('setup').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, k = b.parentNode.dataset.k;
  if (d.g) S.goal = Math.max(180, Math.min(600, S.goal + +d.g)); if (d.m) S.len = Math.max(0, Math.min(42, S.len + +d.m)); if (d.b) S.max = Math.max(100, Math.min(210, S.max + +d.b));
  if (k) S[k] = d.v; if (d.g || d.m || d.b || k) ui();
});

// 심박수(0x180D)와 러닝 센서(0x1814)는 블루투스 표준이라 제조사와 상관없이 같은 방법으로 받는다
const BLE = ['heart_rate', 'running_speed_and_cadence'];
function linkUi(note) {
  $('ble').textContent = links.length ? '더 연결' : '연결';
  $('bleT').textContent = [...links.map(l => `${l.name}: ${l.state}`), note].filter(Boolean).join('\n') || '없어도 달릴 수 있습니다.'; ui();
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
  const l = { cloud: true, name: '시계 앱', state: '시계에서 앱을 열어 주세요', run: true }; let seen; links.push(l); linkUi();
  const say = x => { if (l.state !== x) { l.state = x; linkUi(); } };
  es = new EventSource(code + '.json');
  es.addEventListener('put', e => {
    const m = JSON.parse(e.data), v = m.path === '/' ? m.data : null, first = seen === undefined; if (first) seen = v?.n ?? null;
    if (!v || first || v.n === seen) return; seen = v.n; const t = Date.now(); // 처음 받는 값은 지난번 것일 수 있어 쓰지 않는다
    if (v.h > 0 && owns('beatBy', l, watch.beatAt, t)) { watch.beat = v.h; watch.beatAt = t; }
    if (owns('runBy', l, watch.runAt, t)) { Object.assign(watch, { speed: v.v || 0, total: v.d ?? null, cadence: v.c > 0 && v.c < 120 && v.v > 1.8 ? v.c * 2 : v.c || 0, // 한 발만 센 값이면 두 배
      state: v.s, more: v, runAt: t }); if (tr && !demo && S.mode === 'virtual' && v.s === 1) { follow(t); tr.watch(watch.speed, watch.total, t); } }
    say(v.s === 1 ? '달리는 중, 페이스와 심박수 등 받는 중' : '연결됨, 시계에서 시작을 누르면 출발');
  });
  es.addEventListener('cancel', () => { es.close(); say('연결 코드가 맞지 않습니다'); }); es.onerror = () => { if (es?.readyState === 2) say('연결 코드가 맞지 않습니다'); };
}
$('codeB').onclick = () => { const c = $('code').value.trim().replace(/\.json$/, ''); if (!okCode(c)) { $('codeT').textContent = '연결 코드를 다시 확인해 주세요.'; return; } $('codeT').textContent = '저장했습니다.'; $('code').value = ''; try { localStorage.setItem('watchCode', c); } catch {} S.mode = 'virtual'; cloud(c); };
$('codeOff').onclick = () => { try { localStorage.removeItem('watchCode'); } catch {} S.mode = 'run'; $('codeT').textContent = '연결을 지웠습니다.'; cloud(null); };
// 시계의 시작, 일시정지, 저장을 따라간다
let auto = false, ran = false;
function follow(t) {
  if (!tr || demo || S.mode !== 'virtual' || !watch.runBy?.cloud || t - watch.runAt > 15000) return;
  if (watch.state === 1) { ran = true; if (auto) { auto = false; tr.start(t); tr.total = tr.held ?? null; snd.run(true); } }
  else if (tr.since !== null) { tr.pause(t); auto = true; snd.run(false); }
  if (auto) tr.held = watch.total;
  if (watch.state === 3 && ran) finish();
}
$('ble').onclick = () => connect(false); $('any').onclick = () => connect(true);
$('gps').onclick = () => {
  if (gpsId !== null) return; if (!navigator.geolocation) { $('gpsT').textContent = '이 브라우저는 위치를 지원하지 않습니다.'; return; }
  $('gpsT').textContent = '위치를 찾는 중입니다.';
  gpsId = navigator.geolocation.watchPosition(p => {
    const c = p.coords; fix = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, speed: c.speed ?? null, alt: c.altitude ?? null, t: p.timestamp };
    if (tr && !demo && !watchRuns(Date.now())) tr.fix(fix); $('gps').textContent = '켜짐'; $('gpsT').textContent = `오차 약 ${Math.round(c.accuracy)} m`; if (!tr) ui();
  }, e => { if (e.code === 1) { navigator.geolocation.clearWatch(gpsId); gpsId = null; $('gpsT').textContent = '위치 사용이 거부됐습니다. 휴대폰 설정에서 이 브라우저의 위치를 허용해 주세요.'; } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
};
$('mot').onclick = async () => {
  if (cad) return; try {
    if (typeof DeviceMotionEvent === 'undefined' || DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') throw 0;
    cad = new Cadence(); addEventListener('devicemotion', e => { const a = e.accelerationIncludingGravity; if (a && a.x !== null) cad.add(a.x, a.y, a.z, Date.now()); }); $('mot').textContent = '켜짐';
  } catch { cad = null; $('motT').textContent = '움직임 센서를 쓸 수 없습니다.'; }
};

const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden && tr) { awake(); snd.ac?.resume(); } });
const show = id => ['setup', 'run', 'done'].forEach(s => $(s).hidden = s !== id);
async function begin(isDemo) {
  const b = $(isDemo ? 'demo' : 'start'), old = b.textContent; b.textContent = '소리 준비 중'; b.disabled = true;
  try { await snd.open(); } catch { b.textContent = '소리를 받지 못했습니다. 다시 누르세요'; b.disabled = false; return; }
  b.textContent = old; b.disabled = false; const t = Date.now(); demo = isDemo; tr = new Tracker(S.goal); tr.start(t); bud = new Buddy({ goal: S.goal, soft: S.lead === 'soft', maxBeat: S.max, metres: S.len * 1000 }); snd.strict = S.lead !== 'soft'; snd.bags = {}; prev = t; gap = 2; beats = beatN = 0; auto = ran = false;
  if (!demo && !watchRuns(t) && fix && t - fix.t < 3000) tr.fix({ ...fix, t });
  $('say').textContent = ''; $('pause').textContent = '일시정지'; show('run'); snd.run(true); awake(); tick();
}
$('start').onclick = () => begin(false); $('demo').onclick = () => begin(true);

function tick() {
  if (!tr) return; follow(Date.now()); if (!tr) return; const t = Date.now(), dt = Math.max(0, (t - prev) / 1000); prev = t; const going = tr.since !== null, el = tr.elapsed(t);
  if (demo && going) { demoV = 1000 / S.goal * (1 + .3 * Math.sin(el / 9 - 1.2)); if (!tr.last || t - tr.last.t >= 990) tr.watch(demoV, null, t); }
  const fr = bud.friend, beat = demo ? Math.round(150 + 18 * Math.sin(el / 20)) : beatNow(t), c = demo ? 172 : watch.cadence > 0 && t - watch.runAt < holdOf(watch.runBy) ? watch.cadence : cad?.value(t) ?? null, mine = tr.distance(t);
  if (going) {
    const live = !!tr.last && t - tr.last.t < (watchRuns(t) ? 5000 : 4000), up = watchRuns(t) && !demo ? watch.more?.u : tr.alt;
    const k = bud.tick(el, dt, { mine, speed: tr.speed, live, beat, cadence: c, height: up ?? null }); gap = snd.gap = bud.gap; if (bud.beat) { beats += bud.beat; beatN++; }
    snd.cad = bud.cad; snd.effort = Math.max(0, Math.min(1, -gap / 8)); if (k) $('say').textContent = snd.say(k.say, k.pace);
  }
  const w = watchRuns(t) && !demo ? watch.more : null, more = w ? [['상승 m', w.u], ['파워 W', w.w], ['칼로리', w.k]].filter(x => x[1] != null).map(x => [x[0], Math.round(x[1])]) : [];
  $('nums').innerHTML = [['페이스', pace(tr.pace())], ['심박수', beat ?? '-'], ['거리 km', (mine / 1000).toFixed(2)], ['시간', clock(el)], ['평균 페이스', pace(tr.average(t))], ['케이던스', c || '-'], ...more].map(x => `<div>${x[0]}<b>${x[1]}</b></div>`).join('');
  const a = Math.abs(gap); $('where').textContent = a < 1.5 ? '바로 옆' : (gap > 0 ? '앞 ' : '뒤 ') + Math.round(a) + ' m';
  $('msg').textContent = auto ? ran ? '시계가 멈춰 있습니다' : '시계에서 시작을 누르면 함께 출발합니다' : !going ? '멈춤' : demo ? '미리 듣기' : !tr.last || t - tr.last.t > (watchRuns(t) ? 15000 : 6000) ? '거리 신호를 기다리는 중' : watch.beat !== null && beat === null ? '심박수 신호가 끊겼습니다' : bud.mode === 'stop' ? '잠깐 멈춤' : bud.mode === 'walk' ? '같이 걷는 중' : fr.goal !== fr.base ? `지금 목표 ${pace(fr.goal)}` : '';
}
setInterval(tick, 250);
$('pause').onclick = () => { const t = Date.now(); if (auto) return; if (tr.since === null) { tr.start(t); snd.run(true); $('pause').textContent = '일시정지'; } else { tr.pause(t); snd.run(false); $('pause').textContent = '계속 달리기'; } };
$('end').onclick = () => {
  const t = Date.now(); if (t - endAsk > 3000) { endAsk = t; $('end').textContent = '한 번 더'; setTimeout(() => $('end').textContent = '종료', 3000); return; }
  finish();
};
function finish() {
  const t = Date.now(); if (tr.since !== null) tr.pause(t); snd.run(false); const d = tr.distance(t), s = tr.elapsed(t);
  $('res').textContent = d < 50 ? '기록할 만큼 달리지 않았습니다.' : gap > 1.5 ? `친구가 ${Math.round(gap)} m 앞에서 끝났습니다.` : gap < -1.5 ? `친구보다 ${Math.round(-gap)} m 앞서 끝냈습니다.` : '친구와 나란히 끝냈습니다.';
  $('sum').innerHTML = [['거리', (d / 1000).toFixed(2) + ' km'], ['시간', clock(s)], ['평균 페이스', pace(tr.average(t))], ['평균 심박수', beatN ? Math.round(beats / beatN) : '-'], ['목표 페이스', bud.friend.goal !== bud.friend.base ? `${pace(bud.friend.base)} → ${pace(bud.friend.goal)}` : pace(bud.friend.base)]].map(r => `<div class="line"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
  tr = null; demo = false; lock?.release?.().catch(() => {}); show('done');
}
$('home').onclick = () => { show('setup'); ui(); };
let hold = 0; $('lockB').onclick = () => $('lock').hidden = false;
$('lock').onpointerdown = () => { clearTimeout(hold); hold = setTimeout(() => $('lock').hidden = true, 2000); }; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('lock').addEventListener(e, () => clearTimeout(hold));
$('lock').oncontextmenu = e => e.preventDefault();
try { const h = decodeURIComponent(location.hash.slice(3)); if (location.hash.startsWith('#w=') && okCode(h)) { localStorage.setItem('watchCode', h); S.mode = 'virtual'; history.replaceState(null, '', location.pathname); } const c = localStorage.getItem('watchCode'); if (c && okCode(c)) cloud(c); } catch {}
setInterval(() => { if (!tr && !$('setup').hidden && S.mode === 'virtual') ui(); }, 2000); ui();
}
