{
const $ = i => document.getElementById(i), snd = new FriendSound();
const pace = s => { if (s === null || s > 1800) return '-'; s = Math.round(s); return Math.floor(s / 60) + "'" + String(s % 60).padStart(2, '0') + '"'; };
const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const S = { goal: 330, len: 5, max: 165, mode: 'run', voice: 'f', ear: 'both' };
try { Object.assign(S, JSON.parse(localStorage.getItem('friend') || '{}')); } catch {}
let tr = null, fr = null, tk = null, cad = null, fix = null, gpsId = null, demo = false, demoV = 0, lock = null, prev = 0, gap = 0, endAsk = 0, beats = 0, beatN = 0;
const watch = { beat: null, beatAt: 0, speed: null, cadence: null, total: null, runAt: 0, name: '' }; // 피닉스가 보낸 마지막 값
const beatNow = t => watch.beat !== null && t - watch.beatAt < 8000 ? watch.beat : null, watchRuns = t => S.mode === 'virtual' && watch.speed !== null && t - watch.runAt < 6000;

function ui() {
  $('goal').textContent = pace(S.goal); $('len').textContent = S.len ? S.len + ' km' : '자유'; $('max').textContent = S.max;
  document.querySelectorAll('[data-k] button').forEach(b => b.setAttribute('aria-pressed', S[b.parentNode.dataset.k] === b.dataset.v));
  $('modeT').textContent = S.mode === 'run' ? '심박수는 시계에서, 거리와 페이스는 아이폰 위치로 받습니다. 시계 기록은 평소처럼 남습니다.' : '페이스, 심박수, 케이던스를 모두 시계에서 받습니다. 시계에 달린 경로가 남지 않을 수 있습니다.';
  const t = Date.now(), ok = fix && fix.acc <= RUN.maxAcc || watchRuns(t); $('start').disabled = !ok; $('start').textContent = ok ? '같이 달리기' : S.mode === 'run' ? '아이폰 위치를 켜 주세요' : '피닉스를 연결해 주세요';
  snd.goal = S.goal; if (snd.bags.start) snd.bags.start = null; snd.voice = S.voice; snd.ear = S.ear; snd.route(); try { localStorage.setItem('friend', JSON.stringify(S)); } catch {}
}
$('setup').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, k = b.parentNode.dataset.k;
  if (d.g) S.goal = Math.max(180, Math.min(600, S.goal + +d.g)); if (d.m) S.len = Math.max(0, Math.min(42, S.len + +d.m)); if (d.b) S.max = Math.max(100, Math.min(210, S.max + +d.b));
  if (k) S[k] = d.v; if (d.g || d.m || d.b || k) ui();
});

// 피닉스: 심박수(0x180D)와 러닝 센서(0x1814). 둘은 따로 있어도 되고 하나만 있어도 된다
$('ble').onclick = async () => {
  if (!navigator.bluetooth) { $('bleT').textContent = '이 브라우저는 블루투스를 지원하지 않습니다. 아이폰에서는 Bluefy 앱으로 열어 주세요.'; return; }
  try {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }, { services: ['running_speed_and_cadence'] }], optionalServices: ['heart_rate', 'running_speed_and_cadence'] });
    watch.name = dev.name || '시계'; $('bleT').textContent = '연결하는 중입니다.';
    const listen = async (g, s, c, f) => { try { const ch = await (await g.getPrimaryService(s)).getCharacteristic(c); ch.addEventListener('characteristicvaluechanged', e => f(e.target.value)); await ch.startNotifications(); return true; } catch { return false; } };
    const join = async () => {
      const g = await dev.gatt.connect();
      const a = await listen(g, 'heart_rate', 'heart_rate_measurement', v => { const b = parseHeartRate(v); if (b > 0) { watch.beat = b; watch.beatAt = Date.now(); } });
      const b = await listen(g, 'running_speed_and_cadence', 'rsc_measurement', v => { const r = parseRunning(v), t = Date.now(); Object.assign(watch, r, { runAt: t }); if (tr && !demo && S.mode === 'virtual') tr.watch(r.speed, r.total, t); });
      if (!a && !b) throw Error('none'); $('ble').textContent = '연결됨'; $('bleT').textContent = `${watch.name}: ${[a && '심박수', b && '페이스와 케이던스'].filter(Boolean).join(', ')} 받는 중`; ui();
    };
    let retry = 0; const again = () => join().then(() => retry = 0).catch(() => { if (++retry < 60) setTimeout(again, 5000); });
    dev.addEventListener('gattserverdisconnected', () => { $('ble').textContent = '연결'; $('bleT').textContent = '연결이 끊겨 다시 잇는 중입니다.'; setTimeout(again, 1500); });
    await join();
  } catch { $('bleT').textContent = '연결하지 못했습니다. 시계에서 심박수 방송이나 가상 달리기가 켜져 있는지 확인해 주세요.'; }
};
$('gps').onclick = () => {
  if (gpsId !== null) return; if (!navigator.geolocation) { $('gpsT').textContent = '이 브라우저는 위치를 지원하지 않습니다.'; return; }
  $('gpsT').textContent = '위치를 찾는 중입니다.';
  gpsId = navigator.geolocation.watchPosition(p => {
    const c = p.coords; fix = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, speed: c.speed ?? null, alt: c.altitude ?? null, t: p.timestamp };
    if (tr && !demo && !watchRuns(Date.now())) tr.fix(fix); $('gps').textContent = '켜짐'; $('gpsT').textContent = `오차 약 ${Math.round(c.accuracy)} m`; if (!tr) ui();
  }, e => { if (e.code === 1) { navigator.geolocation.clearWatch(gpsId); gpsId = null; $('gpsT').textContent = '위치 사용이 거부됐습니다. 아이폰 설정에서 이 브라우저의 위치를 허용해 주세요.'; } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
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
  try { await snd.open(); } catch { snd.ac = null; b.textContent = '소리를 받지 못했습니다. 다시 누르세요'; b.disabled = false; return; }
  b.textContent = old; b.disabled = false; const t = Date.now(); demo = isDemo; tr = new Tracker(S.goal); tr.start(t); fr = new Friend(S.goal); fr.d = 2; tk = new Talker(S.max, S.len * 1000); prev = t; gap = 2; beats = beatN = 0;
  if (!demo && !watchRuns(t) && fix && t - fix.t < 3000) tr.fix({ ...fix, t });
  $('say').textContent = ''; $('pause').textContent = '일시정지'; show('run'); snd.run(true); awake(); tick();
}
$('start').onclick = () => begin(false); $('demo').onclick = () => begin(true);

function tick() {
  if (!tr) return; const t = Date.now(), dt = Math.min(5, (t - prev) / 1000); prev = t; const going = tr.since !== null, el = tr.elapsed(t);
  if (demo && going) { demoV = 1000 / S.goal * (1 + .3 * Math.sin(el / 9 - 1.2)); if (!tr.last || t - tr.last.t >= 990) tr.watch(demoV, null, t); }
  const beat = demo ? Math.round(150 + 18 * Math.sin(el / 20)) : beatNow(t), c = demo ? 172 : watchRuns(t) ? watch.cadence : cad?.value(t) ?? null, mine = tr.distance(t);
  if (going) {
    const g = fr.step(dt, mine); gap += (g - gap) * (1 - Math.exp(-dt * .9)); snd.gap = gap; if (beat) { beats += beat; beatN++; }
    snd.cad = c >= 140 && c <= 210 ? c + 2 : 172; snd.effort = Math.max(0, Math.min(1, -gap / 8));
    const k = tk.next(el, { gap, beat, speed: tr.speed, goalSpeed: 1000 / S.goal, metres: mine });
    if (k) { if (k === 'heart' || k === 'tough') fr.ease = 60; $('say').textContent = snd.say(k); }
  }
  $('nums').innerHTML = [['페이스', pace(tr.pace())], ['심박수', beat ?? '-'], ['거리 km', (mine / 1000).toFixed(2)], ['시간', clock(el)], ['평균 페이스', pace(tr.average(t))], ['케이던스', c || '-']].map(x => `<div>${x[0]}<b>${x[1]}</b></div>`).join('');
  const a = Math.abs(gap); $('where').textContent = a < 1.5 ? '바로 옆' : (gap > 0 ? '앞 ' : '뒤 ') + Math.round(a) + ' m';
  $('msg').textContent = !going ? '멈춤' : demo ? '미리 듣기' : !tr.last || t - tr.last.t > 6000 ? '거리 신호를 기다리는 중' : watch.beat !== null && beat === null ? '심박수 신호가 끊겼습니다' : '';
}
setInterval(tick, 250);
$('pause').onclick = () => { const t = Date.now(); if (tr.since === null) { tr.start(t); snd.run(true); $('pause').textContent = '일시정지'; } else { tr.pause(t); snd.run(false); $('pause').textContent = '계속 달리기'; } };
$('end').onclick = () => {
  const t = Date.now(); if (t - endAsk > 3000) { endAsk = t; $('end').textContent = '한 번 더'; setTimeout(() => $('end').textContent = '종료', 3000); return; }
  if (tr.since !== null) tr.pause(t); snd.run(false); const d = tr.distance(t), s = tr.elapsed(t);
  $('res').textContent = d < 50 ? '기록할 만큼 달리지 않았습니다.' : gap > 1.5 ? `친구가 ${Math.round(gap)} m 앞에서 끝났습니다.` : gap < -1.5 ? `친구보다 ${Math.round(-gap)} m 앞서 끝냈습니다.` : '친구와 나란히 끝냈습니다.';
  $('sum').innerHTML = [['거리', (d / 1000).toFixed(2) + ' km'], ['시간', clock(s)], ['평균 페이스', pace(tr.average(t))], ['평균 심박수', beatN ? Math.round(beats / beatN) : '-']].map(r => `<div class="line"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
  tr = null; demo = false; lock?.release?.().catch(() => {}); show('done');
};
$('home').onclick = () => { show('setup'); ui(); };
let hold = 0; $('lockB').onclick = () => $('lock').hidden = false;
$('lock').onpointerdown = () => { clearTimeout(hold); hold = setTimeout(() => $('lock').hidden = true, 2000); }; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('lock').addEventListener(e, () => clearTimeout(hold));
$('lock').oncontextmenu = e => e.preventDefault();
setInterval(() => { if (!tr && !$('setup').hidden && S.mode === 'virtual') ui(); }, 2000); ui();
}
