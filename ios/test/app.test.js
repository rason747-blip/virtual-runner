// 앱 구조 시험: 판단은 따로(여기서는 node vm), 화면은 브라우저. 화면이 꺼진 동안에도 달리기가 이어지는지 본다
const { chromium } = require('playwright'), fs = require('fs'), vm = require('vm'), http = require('http'), path = require('path');
const F = path.join(__dirname, '../../friend/'), J = path.join(__dirname, '../js/'), OUT = process.argv[2];
const srv = http.createServer((q, r) => { let f = q.url.slice(1).split('?')[0] || 'index.html'; f = [F + f, J + f].find(x => fs.existsSync(x)); if (!f) { r.statusCode = 404; return r.end(); }
  let d = fs.readFileSync(f); if (f.endsWith('.html')) d = String(d).replace(/<script[^>]*><\/script>/g, '').replace('</body>', '<script src="mirror.js"></script><script src="dial.js"></script></body>');
  r.setHeader('content-type', { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' }[path.extname(f)] || ''); r.end(d); }).listen(8195);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), bad = [], logs = [], says = [], box = JSON.parse(process.env.BOX || '{}'); let posts = 0, shots = 0, talk = 0, T = Date.now(), gps = false, last, voice = '', failVoice = false;
  const ok = (n, v) => { console.log((v ? '  좋음 ' : '  실패 ') + n); if (!v) bad.push(n); };
  p.on('pageerror', e => bad.push('화면 ' + e.message));
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } }
  const N = { post: s => { posts++; p.evaluate(s => ops(JSON.parse(s)), s).catch(e => bad.push(e.message)); }, stored: () => JSON.stringify(box), store: (k, v) => { v === null ? delete box[k] : box[k] = v; }, read: f => fs.readFileSync(F + f, 'utf8'), gps: v => gps = v, share: (t, u) => { says.push('공유 ' + u.slice(0, 70)); setTimeout(() => A.shared(true), 50); },
    audio: () => true, voice: v => { voice = v; return !failVoice; }, spot: () => shots++, say: (...a) => { says.push(a); talk = T + (a[2] + a[3]) * 1000; return true; }, hush: () => talk = 0, talking: () => talk > T, sound: (...a) => last = a, log: s => { logs.push(s); if (/오류/.test(s)) bad.push(s); } };
  const x = vm.createContext({ N, Date: D }); let A; const go = f => vm.runInContext(fs.readFileSync(fs.existsSync(J + f) ? J + f : F + f, 'utf8'), x, { filename: f });
  await p.exposeFunction('toApp', (k, v) => { if (k === 'tree') { if (!A) { for (const f of ['shim.js', 'tracker.js', 'game.js', 'buddy.js', 'sound.js', 'sound-app.js']) go(f); A = vm.runInContext('APP', x); A.tree(v); go('app.js'); } A.all(); } else A.event(...v); });
  await p.addInitScript(() => { window.webkit = { messageHandlers: { n: { postMessage: ([k, v]) => toApp(k, v) } } }; });
  const settle = () => p.waitForTimeout(120), tx = i => p.evaluate(i => document.getElementById(i).textContent, i), shot = n => OUT && p.screenshot({ path: OUT + n + '.png' });
  let lat = 37.5, acc = 5; const run = async (sec, v, fixes = true) => { for (let i = 0; i < sec * 20; i++) { T += 50; if (gps && fixes && i % 20 === 0) { lat += v / 111195; A.fix(lat, 127, acc, v, 30, T); } A.beat(); if (i % 400 === 0) await new Promise(r => setImmediate(r)); } await settle(); };
  await p.goto('http://localhost:8195/'); await settle(); await shot('1');
  ok('첫 화면 ' + await tx('goal'), await tx('goal') === '5\'30"'); ok('시계 부분 숨김', !await p.isVisible('#ble'));
  await p.click('.big [data-g="-5"]'); await settle(); ok('페이스 바꾸기 ' + await tx('goal'), await tx('goal') === '5\'25"'); await p.click('.big [data-g="5"]');
  await p.locator('#distBox label').dblclick(); await p.keyboard.type('3,5'); await p.keyboard.press('Enter'); await settle(); ok('거리 직접 입력 ' + await p.inputValue('#len'), await p.inputValue('#len') === '3.5' && JSON.parse(box.friend).len === 3.5);
  await p.locator('#goal').dblclick(); await p.keyboard.type('447'); await p.keyboard.press('Enter'); await settle(); ok('앱에서 페이스 직접 입력 ' + await tx('goal'), await tx('goal') === '4\'47"' && await p.isVisible('#goal')); await p.locator('#goal').dblclick(); await p.keyboard.type('530'); await p.keyboard.press('Enter'); await settle();
  await p.waitForTimeout(600); { const r = await p.locator('.dial[data-of=goal]').boundingBox(); await p.mouse.move(200, r.y + 20); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(200 + i * 6.5, r.y + 20); await p.waitForTimeout(20); } await p.mouse.up(); await p.waitForTimeout(500); ok('앱에서 줄자 밀기 ' + await tx('goal'), await tx('goal') === '5\'50"'); for (let i = 0; i < 4; i++) await p.click('.big [data-g="-5"]'); await settle(); ok('버튼으로 되돌리기 ' + await tx('goal'), await tx('goal') === '5\'30"'); }
  await p.click('#look summary'); await p.click('[data-v=m]'); await settle(); ok('목소리 고르기', await p.getAttribute('[data-v=m]', 'aria-pressed') === 'true'); await p.click('[data-v=f]');
  await p.click('#start'); await settle(); ok('위치 켜기', gps); await run(3, 0); ok('시작 버튼 ' + await tx('start'), await tx('start') === '같이 달리기');
  await p.click('#start'); await settle(); await run(60, 2.9); ok('달리는 화면 ' + await tx('where') + ' / ' + await tx('say'), await p.isVisible('#run') && says.length > 0 && shots > 5 && voice === 'f'); await shot('2'); ok('소리 값 ' + last.map(v => typeof v === 'number' ? v.toFixed(1) : v), last.length === 9 && last[3] === true && last[8] === true);
  const n0 = posts, s0 = says.length, before = await tx('nums'); A.seen(false); await run(600, 2.9); ok('화면이 꺼진 10분: 화면에 보낸 것 ' + (posts - n0) + ', 말 ' + (says.length - s0), posts === n0 && says.length > s0 && await tx('nums') === before);
  A.seen(true); await settle(); const nums = await p.evaluate(() => document.getElementById('nums').innerText.replace(/\n/g, ' ')); ok('다시 켜면 ' + nums, /거리 km 1\.9/.test(nums) && /시간 11:0/.test(nums));
  await p.reload(); await settle(); ok('화면이 새로 떠도 이어짐 ' + await tx('where'), await p.isVisible('#run') && !await p.isVisible('#setup')); await shot('3');
  await p.click('#lockB'); await settle(); ok('터치 잠금', await p.isVisible('#lock')); await p.mouse.move(200, 400); await p.mouse.down(); await settle(); await run(2.2, 2.9); await p.mouse.up(); ok('2초 눌러 풀기', !await p.isVisible('#lock'));
  await p.click('#pause'); await settle(); ok('일시정지 ' + await tx('pause'), await tx('pause') === '계속 달리기' && last[3] === false && last[8] === true); await run(20, 0); await p.click('#pause');
  await run(300, 3.1); await p.click('#end'); await settle(); if (!await p.isVisible('#done')) { await p.click('#end'); await settle(); } await run(3, 0); ok('완료 ' + await tx('total') + ' ' + await tx('res') + ' ' + await tx('praise'), await p.isVisible('#done') && JSON.parse(box.runs).length === 1 && (await tx('praise')).length > 3 && last[8] === false); await shot('4');
  await p.click('[data-w=far]'); await settle(); ok('약속 ' + await tx('vowT'), /4 km/.test(await tx('vowT'))); await p.fill('#me', '민수'); await p.click('#share'); await p.waitForTimeout(200); ok('공유 ' + says.at(-1), /^공유 https:\/\/rason747-blip.*#r=/.test(says.at(-1)) && await tx('shareT') === '보냈습니다.');
  await p.click('#home'); await settle(); ok('지난번의 나 켜짐', await p.isEnabled('[data-v=me]')); await p.click('[data-v=me]'); await settle(); await shot('5');
  A.noFix(1); await settle(); ok('위치 거부 안내 ' + await tx('startT'), /이 앱의 위치와 정확한 위치/.test(await tx('startT')));
  await p.click('#demo'); await settle(); await run(100, 0); ok('미리 듣기 ' + await tx('msg'), await p.isVisible('#run')); ok('넘침 없음', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(bad.length ? '문제 ' + bad.join('\n') : '모두 통과'); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
