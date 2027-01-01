// 화면을 바꿀 때 맨 위로. 첫 화면과 완료 화면은 안쪽(.page)이 스크롤된다
window.toTop = () => { scrollTo(0, 0); document.querySelectorAll('.page').forEach(e => e.scrollTop = 0); };
// 줄자처럼 밀어서 맞추는 눈금. 값은 app.js 가 갖고 있고, 여기서는 버튼을 누르거나 숫자를 넣어 알린다
(() => {
  const $ = i => document.getElementById(i), GAP = 13, mmss = s => Math.floor(s / 60) + "'" + String(s % 60).padStart(2, '0');
  const KIND = { // 왼쪽 끝 값, 한 칸, 칸 수, 큰 눈금 간격, 이름표
    goal: { from: 600, step: -5, n: 85, big: 6, name: mmss, read: () => { const m = /(\d+)'(\d+)/.exec($('goal').textContent); return m ? m[1] * 60 + +m[2] : NaN; }, less: '[data-g="5"]', more: '[data-g="-5"]' },
    slow: { from: 600, step: -5, n: 85, big: 6, name: mmss, read: () => { const m = /(\d+)'(\d+)/.exec($('slow').textContent); return m ? m[1] * 60 + +m[2] : NaN; }, less: '[data-l="5"]', more: '[data-l="-5"]' },
    len: { from: .5, step: .25, n: 169, big: 4, off: 2, name: v => v, read: () => parseFloat($('len').value), put: v => { const e = $('len'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } },
    mins: { from: 10, step: 5, n: 59, big: 4, name: v => v, read: () => +$('mins').textContent, less: '[data-n="-5"]', more: '[data-n="5"]' },
    reps: { from: 2, step: 1, n: 29, big: 4, off: 2, name: v => v, read: () => +$('reps').textContent, less: '[data-r="-1"]', more: '[data-r="1"]' },
    cad: { from: 150, step: 1, n: 61, big: 10, name: v => v, read: () => +$('cad').textContent, less: '[data-c="-1"]', more: '[data-c="1"]' },
    zlo: { from: 80, step: 1, n: 121, big: 10, name: v => v, read: () => +$('zlo').textContent, less: '[data-y="-1"]', more: '[data-y="1"]' },
    zhi: { from: 80, step: 1, n: 121, big: 10, name: v => v, read: () => +$('zhi').textContent, less: '[data-z="-1"]', more: '[data-z="1"]' },
    max: { from: 140, step: 5, n: 17, big: 4, name: v => v, read: () => +$('max').textContent, less: '[data-b="-5"]', more: '[data-b="5"]' }
  };
  // 숫자나 메뉴가 바뀔 때마다 톡. 앱에서는 아이폰 진동, 안드로이드 웹에서는 진동.
  // 아이폰 웹은 진동을 막아 두었지만 켜고 끄는 스위치에는 진동이 붙어 있어, 보이지 않는 스위치를 대신 누른다. 안 되는 기종에서는 화면만 튄다
  const app = window.webkit?.messageHandlers?.n, calm = matchMedia('(prefers-reduced-motion:reduce)');
  let sw = null; const flip = () => {
    if (!sw) { sw = document.createElement('label'); sw.setAttribute('aria-hidden', 'true'); sw.style.display = 'none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); sw.append(i); for (const t of ['click', 'input', 'change']) sw.addEventListener(t, e => e.stopPropagation()); document.head.append(sw); }
    sw.click();
  };
  const buzz = n => { if (app) app.postMessage(['tap', n]); else if (navigator.vibrate) navigator.vibrate([10, 16, 24][n]); else if ('switch' in HTMLInputElement.prototype) flip(); };
  const pop = (e, pseudoElement, by) => { if (!calm.matches) e.animate?.([{ transform: `scale(${by})` }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out', ...pseudoElement && { pseudoElement } }); };
  const tap = (d, i) => {
    const kind = i === 0 || i === d.k.n - 1 ? 2 : (i - (d.k.off || 0)) % d.k.big === 0 ? 1 : 0; buzz(kind);
    if (!calm.matches) d.e.animate?.([{ transform: `scale(${[1.25, 1.55, 1.7][kind]})` }, { transform: 'scale(1)' }], { duration: 140, easing: 'ease-out', pseudoElement: '::before' });
  };
  const all = [...document.querySelectorAll('.dial')].map(e => {
    const k = KIND[e.dataset.of], tape = document.createElement('div'), d = { e, k, at: -1, live: false, held: false, last: 0 }; tape.className = 'tape'; tape.style.width = `calc(50% + ${(k.n - 1) * GAP}px)`; e.setAttribute('aria-hidden', 'true');
    let h = ''; for (let i = 0; i < k.n; i++) { const b = (i - (k.off || 0)) % k.big === 0; h += `<i style="--i:${i}"${b ? ' class="b"' : ''}>${b ? k.name(k.from + i * k.step) : ''}</i>`; } tape.innerHTML = h; e.append(tape);
    const hold = v => () => { d.held = v; d.last = Date.now(); if (v) { d.live = true; e.classList.add('snap'); if (app) app.postMessage(['tap', -1]); } };
    for (const t of ['touchstart', 'pointerdown']) e.addEventListener(t, hold(true), { passive: true }); for (const t of ['touchend', 'touchcancel']) e.addEventListener(t, hold(false), { passive: true });
    e.addEventListener('wheel', () => { d.live = true; d.last = Date.now(); }, { passive: true });
    // 마우스로 끌기
    let x = null; e.addEventListener('pointerdown', v => { if (v.pointerType === 'mouse') { x = v.clientX + e.scrollLeft; e.setPointerCapture(v.pointerId); } }); e.addEventListener('pointermove', v => { if (x !== null) e.scrollLeft = x - v.clientX; }); for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, v => { if (v.pointerType === 'mouse') { x = null; hold(false)(); } });
    e.addEventListener('scroll', () => {
      if (!d.live) return; d.last = Date.now(); const i = Math.max(0, Math.min(k.n - 1, Math.round(e.scrollLeft / GAP))); if (i === d.at) return; tap(d, i);
      if (k.put) k.put(k.from + i * k.step); else for (let c = Math.abs(i - d.at); c--;) document.querySelector(i > d.at ? k.more : k.less).click(); d.at = i;
    }, { passive: true });
    return d;
  });
  const sync = () => { for (const d of all) {
    if (!d.e.clientWidth) { d.at = -1; continue; } const v = d.k.read(); if (!Number.isFinite(v)) continue; const t = Math.max(0, Math.min(d.k.n - 1, (v - d.k.from) / d.k.step));
    if (d.live) { if (d.held || Date.now() - d.last < 140) continue; d.live = false; d.e.classList.remove('snap'); d.at = Math.round(t); if (d.k.put) $('len').dispatchEvent(new Event('change', { bubbles: true })); d.e.scrollTo({ left: d.at * GAP, behavior: 'smooth' }); d.last = Date.now(); continue; } // 손을 떼면 가까운 눈금에 멈춘다
    if (Date.now() - d.last < 400) continue; if (Math.abs(d.e.scrollLeft - t * GAP) > 1) d.e.scrollTo({ left: t * GAP, behavior: d.at < 0 ? 'auto' : 'smooth' }); d.at = Math.round(t);
  } };
  setInterval(sync, 100); sync();
  // 달리면 바닥이 뒤로 흐른다. 멈추면 멈춘다. 움직임을 줄이도록 해 둔 휴대폰에서는 움직이지 않는다
  const lane = $('lane'), flow = calm.matches ? null : $('ground').animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(720px)' }], { duration: 9000, iterations: Infinity });
  if (flow) { const go = () => { const v = +lane.dataset.v || 0; if (v < .3) flow.pause(); else { flow.updatePlaybackRate(v / 3); if (flow.playState !== 'running') flow.play(); } lane.classList.toggle('go', v >= .3); }; new MutationObserver(go).observe(lane, { attributes: true, attributeFilter: ['data-v'] }); go(); }
  // 페이스 그래프의 점을 위아래로 끌기. 왼쪽 시작, 가운데 모양, 오른쪽 마지막
  const graph = $('graph'), press = (q, n) => { while (n-- > 0) document.querySelector(q).click(); }; let g = null;
  graph.addEventListener('pointerdown', e => {
    const v = graph.querySelector('svg'); if (!v || g) return; const r = v.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, d = v.dataset, n = +d.n, flat = n < 3 || d.slow === d.goal, one = (344 / 390) / n / 2 + .06, a = Math.max(one, .3);
    const kind = flat ? x < .5 ? 'slow' : 'goal' : x < a ? 'slow' : x > 1 - a ? 'goal' : 'bend'; g = { kind, y: e.clientY, px: +d.px * r.width / 390, slow: +d.slow, goal: +d.goal, from: +d[kind], at: +d[kind] }; graph.setPointerCapture(e.pointerId); if (app) app.postMessage(['tap', -1]);
  });
  graph.addEventListener('pointermove', e => {
    if (!g) return; const up = (g.y - e.clientY) / g.px; let to;
    if (g.kind === 'bend') { const f = Math.max(.25, Math.min(.71, .5 ** (2 ** (g.from / 5)) + up / (g.slow - g.goal))); to = Math.max(-5, Math.min(5, Math.round(5 * Math.log2(Math.log(f) / Math.log(.5))))); if (to === g.at) return; press(`[data-e="${to > g.at ? 1 : -1}"]`, Math.abs(to - g.at)); }
    else { to = g.from - Math.round(Math.max(-30, Math.min(30, up)) / 5) * 5; to = Math.max(180, Math.min(600, g.kind === 'slow' ? Math.max(g.goal, to) : Math.min(g.slow, to))); const n = Math.round((to - g.at) / 5); if (!n) return; to = g.at + n * 5; press(`[data-${g.kind === 'slow' ? 'l' : 'g'}="${n > 0 ? 5 : -5}"]`, Math.abs(n)); }
    g.at = to; buzz(g.kind === 'bend' && !to ? 1 : 0);
  });
  for (const t of ['pointerup', 'pointercancel']) graph.addEventListener(t, () => { g = null; });
  // 메뉴를 고르거나 느리게·빠르게를 누를 때도 톡. 줄자가 대신 누르는 것(isTrusted 아님)은 이미 울렸으므로 뺀다
  document.addEventListener('click', e => {
    const b = e.isTrusted && e.target.closest?.('#setup .seg button,#setup .ends button'); if (!b || b.disabled) return; const seg = b.closest('.seg');
    if (!seg) { buzz(0); pop(b, '', .92); return; } if (b.getAttribute('aria-pressed') === 'true') return; buzz(1); pop(b, '', .9); pop(seg, '::after', 1.5);
  }, true);
  // 숫자를 두 번 누르면 그 자리에서 직접 넣는다
  let was = null, when = 0; const twice = e => { const t = Date.now(), y = was === e && t - when < 420; was = y ? null : e; when = t; return y; };
  const open = (out, i) => {
    i.value = out.textContent.replace(/"/g, ''); i.className = out.className; buzz(1); out.hidden = true; i.hidden = false; i.focus(); i.select();
    i.onblur = () => { i.hidden = true; out.hidden = false; };
  };
  for (const i of document.querySelectorAll('input[data-set]')) {
    const out = $(i.dataset.set); out.addEventListener('click', () => { if (twice(out)) open(out, i); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
    i.addEventListener('input', () => { const n = i.value.replace(/\D/g, '').slice(0, /goal|slow/.test(i.dataset.set) ? 4 : 3); i.value = /goal|slow/.test(i.dataset.set) && n.length > 2 ? n.slice(0, -2) + "'" + n.slice(-2) : n; });
  }
  const len = $('len'); len.parentNode.addEventListener('click', e => { if (document.activeElement === len) return; e.preventDefault(); if (twice(len)) len.focus(); });
  document.addEventListener('pointerdown', e => { const a = document.activeElement; if (a && a.localName === 'input' && a.closest('#setup') && !a.parentNode.contains(e.target)) a.blur(); });
})();
