// 웹판 app.js 를 고치지 않고 앱 안(JavaScriptCore)에서 돌리기 위한 가짜 브라우저.
// 화면이 꺼지면 웹 화면은 멈추므로, 판단은 여기서 하고 화면(mirror.js)에는 바뀐 값만 보낸다. N 은 앱(Swift)이 넣어 준다.
'use strict';
var window = globalThis, APP = {}; // APP: 앱이 부르는 함수들
{
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // 화면 값
  const now = new Map(), late = new Map(); let nodes = [], seen = true;
  const put = (e, p, v) => { if (e.i < 0) return; const k = e.i + '|' + p; if (now.get(k) === v) return; now.set(k, v); late.set(k, v); };
  const pack = m => JSON.stringify([...m].map(([k, v]) => { const j = k.indexOf('|'); return [+k.slice(0, j), k.slice(j + 1), v]; }));
  const flush = () => { if (seen && late.size) N.post(pack(late)); late.clear(); };
  class El {
    constructor(i, n) { this.i = i; [this.tag, this.id, this.dataset, this.up, this.before] = n; this.h = !!n[5]; this.off = !!n[6]; this.t = n[7] || ''; this.html = esc(this.t); this.val = ''; this.on = {}; this.css = new Set(); const me = this;
      this.style = new Proxy({}, { set(o, k, v) { o[k] = v; put(me, 's:' + k, v); return true; } });
      this.classList = { toggle(c, v) { v ? me.css.add(c) : me.css.delete(c); put(me, 'c:' + c, !!v); } }; }
    get parentNode() { return nodes[this.up] || null; } get previousElementSibling() { return nodes[this.before] || null; }
    get textContent() { return this.t; } set textContent(v) { this.t = String(v).replace('이 브라우저의 위치를', '이 앱의 위치와 정확한 위치를'); this.html = esc(this.t); put(this, 'h', this.html); }
    set innerHTML(v) { this.html = v; put(this, 'h', v); } get innerHTML() { return this.html; }
    get hidden() { return this.h; } set hidden(v) { this.h = !!v; put(this, 'hidden', this.h); }
    get disabled() { return this.off; } set disabled(v) { this.off = !!v; put(this, 'disabled', this.off); }
    get value() { return this.val; } set value(v) { this.val = String(v); put(this, 'v', this.val); }
    set content(v) { } setAttribute(k, v) { put(this, 'a:' + k, String(v)); }
    append(e) { this.html += `<${e.tag} class="${esc(e.className || '')}">${e.html}</${e.tag}>`; put(this, 'h', this.html); }
    closest(t) { for (let e = this; e; e = e.parentNode) if (e.tag === t) return e; return null; }
    addEventListener(t, f) { (this.on[t] ||= []).push(f); } select() { } blur() { } focus() { }
  }
  const fire = (e, t, x) => { const ev = { target: e, preventDefault() { }, ...x }; for (let n = e; n; n = n.parentNode) { n['on' + t]?.(ev); for (const f of n.on[t] || []) f(ev); if (t === 'focus' || t === 'blur') break; } };
  const byId = {}, bare = new El(-1, ['meta', '', {}, -1, -1]), docOn = {}, winOn = {};
  window.document = {
    hidden: false, activeElement: null, getElementById: i => byId[i] || null, createElement: t => new El(-1, [t, '', {}, -1, -1]),
    querySelector(q) { const m = /^\[data-(\w)=(\w+)\]$/.exec(q); return m ? nodes.find(n => n.dataset[m[1]] === m[2]) || null : bare; },
    querySelectorAll: s => nodes.filter(n => n.tag === 'button' && (s === '#scenes button' ? n.dataset.s : n.parentNode?.dataset.k)), // app.js 가 쓰는 두 가지뿐
    addEventListener(t, f) { (docOn[t] ||= []).push(f); }
  };
  window.addEventListener = (t, f) => { (winOn[t] ||= []).push(f); }; window.scrollTo = () => N.post('[[-1,"top",0]]');
  // 시간. 앱이 0.05초마다 깨운다
  const timers = new Map(); let tid = 0; const add = (f, ms, rep) => { timers.set(++tid, { f, at: Date.now() + (ms || 0), ms: ms || 0, rep }); return tid; };
  window.setTimeout = (f, ms) => add(f, ms, false); window.setInterval = (f, ms) => add(f, ms, true); window.clearTimeout = window.clearInterval = i => { timers.delete(i); };
  // 저장
  const box = JSON.parse(N.stored()); window.localStorage = { getItem: k => Object.hasOwn(box, k) ? box[k] : null, setItem(k, v) { v = String(v); if (box[k] === v) return; box[k] = v; N.store(k, v); }, removeItem(k) { delete box[k]; N.store(k, null); } };
  window.location = { origin: 'https://rason747-blip.github.io', pathname: '/virtual-runner/friend/', hash: '' }; window.history = { replaceState() { location.hash = ''; } };
  // 시계 신호. 앱(Swift)이 받은 글을 그대로 넘겨주면 여기서 나눈다. 끊기면 3초 뒤 다시 잇는다
  let es = null; window.EventSource = class { constructor(u) { this.u = u; this.f = {}; this.buf = ''; this.readyState = 0; es = this; N.stream(u); } addEventListener(t, f) { this.f[t] = f; } close() { this.readyState = 2; if (es === this) { es = null; N.stream(''); } } };
  const stream = s => { const me = es; if (!me) return; if (s === null) { me.buf = ''; setTimeout(() => { if (es === me) N.stream(me.u); }, 3000); return; }
    me.readyState = 1; const all = (me.buf + s).replace(/\r/g, '').split('\n\n'); me.buf = all.pop(); for (const x of all) { const g = k => x.split('\n').filter(l => l.startsWith(k + ':')).map(l => l.slice(k.length + 1).trim()).join('\n'); if (es === me) me.f[g('event') || 'message']?.({ data: g('data') }); } };
  window.DeviceMotionEvent = class { };
  const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; // 기록 링크에 쓴다
  window.btoa = s => { let o = ''; for (let i = 0; i < s.length; i += 3) { const n = s.charCodeAt(i) << 16 | (s.charCodeAt(i + 1) || 0) << 8 | (s.charCodeAt(i + 2) || 0); o += A64[n >> 18] + A64[n >> 12 & 63] + (i + 1 < s.length ? A64[n >> 6 & 63] : '=') + (i + 2 < s.length ? A64[n & 63] : '='); } return o; };
  window.atob = s => { let o = '', b = 0, n = 0; for (const c of s.replace(/=+$/, '')) { const v = A64.indexOf(c); if (v < 0) throw Error('atob'); b = b << 6 | v; n += 6; if (n >= 8) { n -= 8; o += String.fromCharCode(b >> n & 255); b &= (1 << n) - 1; } } return o; };
  let pos = null, share = null, knob = 0; const keyOn = {}; // knob 이어폰 버튼: 0 안 씀, 1 달리는 중, 2 멈춤
  window.Audio = class { play() { return Promise.resolve(); } pause() { } };
  window.navigator = {
    userAgent: 'friend-app', mediaSession: { playbackState: 'none', setActionHandler(k, f) { keyOn[k] = f; } }, geolocation: { watchPosition(ok, no) { pos = { ok, no }; N.gps(true); return 1; }, clearWatch() { pos = null; N.gps(false); } },
    share: o => new Promise((ok, no) => { share = { ok, no }; N.share(o.text, o.url); })
  };
  let lastTalk = false;
  const alive = () => !!byId.run && !byId.run.hidden || !!APP.snd?.waiting; // 시계의 START 를 기다리는 동안에도 깨어 있는다
  const sound = () => { const s = APP.snd, k = !keyOn.pause ? 0 : navigator.mediaSession.playbackState === 'paused' ? 2 : 1; if (k !== knob) N.remote(knob = k); if (!s) return; N.sound(s.gap, s.cad || 0, s.effort, s.on, s.quiet, s.firm, s.ear === 'one', (s.voice === 'm') !== !!s.other, alive() || !!s.passing, s.heard ?? Math.abs(s.gap), s.warm, s.calm, s.brush, s.hunt, s.win, s.level ?? 1, s.other ? s.far : s.gap, !!s.other); };
  const run = f => (...a) => { try { f(...a); } catch (e) { N.log('오류 ' + e + ' ' + (e.stack || '')); } sound(); Promise.resolve().then(() => Promise.resolve()).then(flush); };
  Object.assign(APP, {
    tree: tx => { const first = !nodes.length; if (first) { nodes = JSON.parse(tx).map((n, i) => new El(i, n)); for (const n of nodes) if (n.id) byId[n.id] = n; } return first; },
    all() { late.clear(); N.post(pack(now)); }, // 화면을 다시 켰을 때 지금 값을 모두 보낸다
    seen: v => { seen = v; document.hidden = !v; if (v) APP.all(); for (const f of docOn.visibilitychange || []) f(); }, alive,
    beat: run(() => { const t = Date.now(); for (const [i, x] of [...timers]) if (t >= x.at && timers.has(i)) { if (x.rep) x.at = t - x.at > 1000 ? t + x.ms : x.at + x.ms; else timers.delete(i); x.f(); }
      const k = N.talking(), s = APP.snd; if (lastTalk && !k && s?.talking) s.talking.onended?.(); lastTalk = k; }),
    event: run((i, t, v, key) => { const e = nodes[i]; if (!e || t === 'click' && e.closest('button')?.disabled) return; if (v !== null) { e.val = v; now.set(i + '|v', v); } if (t === 'focus') document.activeElement = e; if (t === 'blur') document.activeElement = null; fire(e, t, { key }); }),
    fix: run((lat, lon, acc, speed, alt, t) => pos?.ok({ timestamp: t, coords: { latitude: lat, longitude: lon, accuracy: acc, speed, altitude: alt } })),
    stream: run(stream), // 시계 신호 조각, 끊기면 null
    press: run(() => keyOn.pause?.()), // 이어폰 버튼
    noFix: run(code => pos?.no({ code })),
    motion: (x, y, z) => { for (const f of winOn.devicemotion || []) f({ accelerationIncludingGravity: { x, y, z } }); },
    wantsMotion: () => !!winOn.devicemotion,
    shared: run(ok => { const s = share; share = null; if (s) ok ? s.ok() : s.no({ name: 'AbortError' }); }),
  });
}
