{
const $ = i => document.getElementById(i), cv = $('cv'), g = cv.getContext('2d');
const pace = s => { if (s === null || s > 1800) return '-'; s = Math.round(s); return Math.floor(s / 60) + "'" + String(s % 60).padStart(2, '0') + '"'; };
const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let goal = load('goal', 330), tr = null, cad = null, hr = null, hrAt = 0, lastFix = null, watching = false, demo = 0, lock = null;
let shown = 0, side = 0, flash = 0, flashText = '', prev = 0, phase = 0, endAsk = 0, lastText = 0;

const show = id => ['setup', 'run', 'done'].forEach(s => $(s).hidden = s !== id);
const setGoal = v => { goal = Math.max(180, Math.min(600, v)); save('goal', goal); $('goal').textContent = pace(goal); };
$('slow').onclick = () => setGoal(goal + 5); $('quick').onclick = () => setGoal(goal - 5);

// 위치
$('gps').onclick = () => {
  if (watching) return; if (!navigator.geolocation) { $('gpsT').textContent = '이 브라우저는 위치를 지원하지 않습니다.'; return; }
  watching = true; $('gpsT').textContent = '위치를 찾는 중입니다. 하늘이 트인 곳이 좋습니다.';
  const id = navigator.geolocation.watchPosition(p => {
    if (demo) return; const c = p.coords;
    lastFix = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, speed: c.speed ?? null, alt: c.altitude ?? null, t: p.timestamp };
    const ok = c.accuracy <= 20; $('gpsT').textContent = `오차 약 ${Math.round(c.accuracy)} m` + (ok ? ', 준비됐습니다.' : ', 조금 더 기다려 주세요.');
    $('gps').textContent = '켜짐'; $('start').disabled = c.accuracy > RUN.maxAcc; $('start').textContent = c.accuracy > RUN.maxAcc ? '위치를 찾는 중' : '달리기 시작';
    tr?.fix(lastFix);
  }, e => {
    if (e.code === 1) { watching = false; navigator.geolocation.clearWatch(id); $('gpsT').textContent = '위치 사용이 거부됐습니다. 아이폰 설정에서 이 브라우저의 위치를 허용해 주세요.'; }
    else $('gpsT').textContent = '위치를 아직 찾지 못했습니다.';
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
};

// 케이던스
$('mot').onclick = async () => {
  if (cad) return;
  try {
    if (typeof DeviceMotionEvent === 'undefined') throw 0;
    if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') throw 0;
    cad = new Cadence(); addEventListener('devicemotion', e => { const a = e.accelerationIncludingGravity; if (a && a.x !== null) cad.add(a.x, a.y, a.z, Date.now()); });
    $('mot').textContent = '켜짐'; $('motT').textContent = '달리기 시작하면 표시됩니다.';
  } catch { $('motT').textContent = '움직임 센서를 쓸 수 없습니다.'; }
};

// 심박수
$('hr').onclick = async () => {
  if (!navigator.bluetooth) { $('hrT').textContent = '이 브라우저는 블루투스를 지원하지 않습니다. 심박수 없이도 달릴 수 있습니다.'; return; }
  try {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
    const join = async () => {
      const ch = await (await (await dev.gatt.connect()).getPrimaryService('heart_rate')).getCharacteristic('heart_rate_measurement');
      ch.addEventListener('characteristicvaluechanged', e => { hr = parseHeartRate(e.target.value); hrAt = Date.now(); if (!$('setup').hidden) $('hrT').textContent = `${dev.name || '심박계'} 연결됨, ${hr}`; });
      await ch.startNotifications();
    };
    dev.addEventListener('gattserverdisconnected', () => { $('hrT').textContent = '연결이 끊겼습니다.'; $('hr').textContent = '연결'; let n = 0; const again = () => join().then(() => $('hr').textContent = '연결됨').catch(() => ++n < 6 && setTimeout(again, 5000)); setTimeout(again, 2000); });
    await join(); $('hr').textContent = '연결됨'; $('hrT').textContent = '연결됐습니다.';
  } catch { $('hrT').textContent = '연결하지 못했습니다. 시계에서 심박수 방송이 켜져 있는지 확인해 주세요.'; }
};

const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden && tr) awake(); });

function begin(isDemo) {
  tr = new Tracker(goal); const t = Date.now(); tr.start(t); demo = isDemo ? 1 : 0;
  if (!demo && lastFix && t - lastFix.t < 3000) tr.fix({ ...lastFix, t });
  shown = prev = side = flash = 0; $('pause').textContent = '일시정지'; $('end').textContent = '종료'; endAsk = 0;
  show('run'); size(); awake(); text(t);
}
$('start').onclick = () => begin(false); $('demo').onclick = () => begin(true);
let demoM = 0;
setInterval(() => { // 미리 보기: 목표보다 조금 빨라졌다 느려졌다 하는 가짜 위치
  if (!demo || !tr || tr.since === null) return; const t = Date.now(), v = 1000 / goal * (1 + .28 * Math.sin(tr.elapsed(t) / 7));
  demoM += v; tr.fix({ lat: 37.5 + demoM / 111195, lon: 127, acc: 5, speed: v, alt: 12, t });
}, 1000);

$('pause').onclick = () => { const t = Date.now(); if (tr.since === null) { tr.start(t); $('pause').textContent = '일시정지'; } else { tr.pause(t); $('pause').textContent = '계속 달리기'; } };
$('end').onclick = () => {
  const t = Date.now(); if (t - endAsk > 3000) { endAsk = t; $('end').textContent = '한 번 더 누르면 종료'; setTimeout(() => $('end').textContent = '종료', 3000); return; }
  if (tr.since !== null) tr.pause(t);
  const d = tr.distance(t), s = tr.elapsed(t), gp = tr.gap(t), avg = tr.average(t);
  $('res').textContent = d < 50 ? '기록할 만큼 달리지 않았습니다.' : gp > 1 ? `러너가 ${Math.round(gp)} m 앞서 들어왔습니다.` : gp < -1 ? `러너를 ${Math.round(-gp)} m 차이로 이겼습니다.` : '러너와 나란히 들어왔습니다.';
  $('sum').innerHTML = [['거리', (d / 1000).toFixed(2) + ' km'], ['시간', clock(s)], ['평균 페이스', pace(avg)], ['러너 페이스', pace(goal)]].map(r => `<div class="line"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
  if (!demo && d >= 50) save('runs', [{ at: t, d, s, goal, gap: gp }, ...load('runs', [])].slice(0, 10));
  tr = null; demo = 0; lock?.release?.().catch(() => {}); lock = null; show('done');
};
$('home').onclick = () => { history(); show('setup'); };
function history() {
  $('hist').innerHTML = load('runs', []).map(r => `<div class="line"><span>${new Date(+r.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}</span><b>${(r.d / 1000).toFixed(2)} km, ${pace(r.s / r.d * 1000)}</b></div>`).join('');
  if ($('hist').innerHTML) $('hist').insertAdjacentHTML('afterbegin', '<h2 style="margin-top:28px">지난 달리기</h2>');
}

function text(t) {
  const beat = hr !== null && t - hrAt < 10000 ? hr : null, c = demo ? 172 : cad?.value(t) ?? null;
  const v = [['페이스', pace(tr.pace())], beat !== null ? ['심박수', beat] : ['고도 m', tr.alt === null ? '-' : Math.round(tr.alt)], ['거리 km', (tr.distance(t) / 1000).toFixed(2)], ['시간', clock(tr.elapsed(t))], ['평균 페이스', pace(tr.average(t))], ['케이던스', c ?? '-']];
  $('nums').innerHTML = v.map(x => `<div>${x[0]}<b>${x[1]}</b></div>`).join('');
  const lost = tr.since !== null && (!tr.last || t - tr.last.t > 6000);
  $('msg').textContent = tr.since === null ? '멈춤' : lost ? '위치 신호를 기다리는 중' : demo ? '미리 보기' : '';
}

let W = 0, H = 0;
function size() { const D = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * D; cv.height = H * D; g.setTransform(D, 0, 0, D, 0, 0); }
const sizer = new ResizeObserver(size); sizer.observe(cv);

function runner(x, y, z, p, front) {
  const C = { skin: '#ffd0b0', top: '#ffd640', dark: '#38c6e8', shoe: '#ff7d5c', hair: '#b98cff', line: '#fff' }, up = Math.abs(Math.sin(p)) * .025, q = (a, b) => [x + a * z, y - (b + up) * z];
  const ln = (w, col, ...pt) => { g.strokeStyle = col; g.lineWidth = w * z; g.beginPath(); pt.forEach((v, i) => i ? g.lineTo(...q(...v)) : g.moveTo(...q(...v))); g.stroke(); };
  const oval = (a, b, rx, ry, col) => { const u = q(a, b); g.fillStyle = col; g.beginPath(); g.ellipse(u[0], u[1], rx * z, ry * z, 0, 0, 7); g.fill(); };
  g.lineCap = g.lineJoin = 'round';
  const leg = s => { const v = s * Math.sin(p), l = Math.max(0, v), k = [s * .066, .29 + .03 * l], f = [s * (.05 - .012 * l), .045 + .23 * l]; ln(.085, C.skin, [s * .052, .5], k); ln(.066, C.skin, k, f); ln(.105, C.dark, [s * .052, .5], [s * .06, .385]); oval(...f, .036, .03 + .035 * l, C.shoe); if (l > .4) oval(...f, .015, .04, C.line); };
  const arm = s => { const v = -s * Math.sin(p) * (front ? -1 : 1), b = Math.max(0, -v); ln(.05, C.skin, [s * .115, .8], [s * (.185 + .015 * v), .655 + .03 * v], [s * (.165 - .075 * b), .63 + .12 * b + .03 * v]); ln(.062, C.top, [s * .112, .8], [s * .145, .74]); };
  (Math.sin(p) > 0 ? [-1, 1] : [1, -1]).forEach(leg); if (!front) [-1, 1].forEach(arm);
  g.fillStyle = C.top; g.beginPath(); [[-.13, .82], [-.05, .845], [.05, .845], [.13, .82], [.095, .53], [-.095, .53]].forEach((v, i) => i ? g.lineTo(...q(...v)) : g.moveTo(...q(...v))); g.fill();
  ln(.05, C.dark, [-.075, .525], [.075, .525]); ln(.05, C.skin, [0, .84], [0, .88]); if (front) [-1, 1].forEach(arm);
  oval(0, .925, .056, .068, front ? C.skin : C.hair);
  if (front) { const u = q(0, .935); g.fillStyle = C.hair; g.beginPath(); g.ellipse(u[0], u[1], .06 * z, .066 * z, 0, Math.PI, 0); g.fill(); } else ln(.036, C.hair, [0, .935], [Math.sin(p) * .03, .86]);
}
function draw() {
  g.clearRect(0, 0, W, H); const a = Math.abs(shown), back = shown < -.8, bw = Math.min(W * .46, 220), cx = W - bw / 2, foot = H - 58, top = H * .1, tall = Math.min((foot - top) * .95, bw * 1.35);
  if (!back) { const s = Math.max(.15, 1 / (1 + Math.max(0, shown) / 7)), y = foot - (foot - top) * .55 * (1 - Math.pow(s, .75)); g.fillStyle = '#2b7f95'; g.beginPath(); g.ellipse(cx, y, tall * .18 * s, tall * .03 * s, 0, 0, 7); g.fill(); runner(cx, y, tall * s, phase, false); }
  else { const s = Math.max(.2, .84 / (1 + a / 9)), h = Math.min(bw, foot - top); g.save(); g.beginPath(); g.roundRect(cx - bw / 2 + 2, foot - h, bw - 4, h, 22); g.fillStyle = '#123c4a'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.clip(); runner(cx, foot - h * (.06 + .5 * (1 - Math.pow(s, .75))), h * s, phase, true); g.restore(); }
  g.font = '700 30px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillStyle = flash > 0 || a < 4 ? '#ffe14d' : '#fff';
  g.fillText(flash > 0 ? flashText : a <= .8 ? '나란히' : (back ? '뒤 ' : '앞 ') + (a < 10 ? a.toFixed(1) : Math.round(a)) + ' m', cx, H - 14);
}
const loop = () => {
  requestAnimationFrame(loop); if (!tr) return; const t = Date.now(), dt = Math.min(1, (t - prev) / 1000); prev = t; if (!W) size();
  shown += (tr.gap(t) - shown) * (1 - Math.exp(-dt * .9)); if (tr.since !== null) phase += dt * 9; flash = Math.max(0, flash - dt);
  const now = shown > 1.5 ? 1 : shown < -1.5 ? -1 : side; // 경계에서 깜빡이지 않게 1.5 m 넘어야 바뀐다
  if (now !== side) { if (side) { flash = 2.5; flashText = now < 0 ? '추월!' : '따라잡힘!'; } side = now; }
  if (t - lastText > 500) { lastText = t; text(t); } draw();
};
setGoal(goal); history(); requestAnimationFrame(loop);
}
