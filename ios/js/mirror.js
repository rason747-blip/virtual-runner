// 화면. 판단은 하지 않고, 누른 것을 앱에 보내고 앱이 보낸 값을 그린다
(() => {
  const send = (k, v) => webkit.messageHandlers.n.postMessage([k, v]);
  document.querySelector('.foot').firstChild.data = '화면을 꺼도 측정과 소리가 이어집니다. 이어폰 버튼으로 멈추고 이어 달릴 수 있습니다. 음악을 함께 틀면 버튼은 음악에 쓰입니다. 주변 소리가 들리게 하고 안전한 곳에서 달리세요. 목소리는 AI 음성(Qwen3-TTS), 발소리와 숨소리는 CC0 녹음(Ryding, soundmary, MentalSanityOff, Kuroseishin, UncleSigmund)입니다. 귀 울림 자료는 SADIE(University of York, Google)와 IRCAM Listen, 소리 압축 계산은 WebKit에서 가져왔습니다.';
  const all = [...document.body.querySelectorAll('*')], at = new Map(all.map((e, i) => [e, i])), id = e => at.has(e) ? at.get(e) : -1;
  // 첫 버전은 휴대폰 위치만 쓴다. 시계 연결 부분은 숨긴다
  const css = document.createElement('style'); css.textContent = '#modeT,[data-k=mode],#gear>h2:first-of-type,.line:has(#ble),#any,#gear details{display:none!important}body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}input{-webkit-user-select:text;user-select:text}'; document.head.append(css);
  document.querySelector('#gear summary').textContent = '위치와 걸음 측정';
  const nodes = all.map(e => [e.localName, e.id, { ...e.dataset }, id(e.parentElement), id(e.previousElementSibling), e.hidden, !!e.disabled, e.children.length ? '' : e.textContent]);
  window.ops = list => { for (const [i, p, v] of list) {
    if (i < 0) { scrollTo(0, 0); continue; } const e = all[i], [k, n] = p.split(':');
    if (k === 'h') e.innerHTML = v; else if (k === 'hidden' || k === 'disabled') e[k] = v; else if (k === 'v') { if (e.value !== v) e.value = v; } else if (k === 's') e.style[n] = v; else if (k === 'c') e.classList.toggle(n, v); else if (k === 'a') e.setAttribute(n, v);
  } };
  const tell = (t, e, key) => { let n = e.target; while (n && !at.has(n)) n = n.parentElement; if (n) send('event', [at.get(n), t, n.localName === 'input' ? n.value : null, key || null]); };
  document.addEventListener('click', e => tell('click', e));
  for (const t of ['input', 'change']) document.addEventListener(t, e => tell(t, e));
  for (const t of ['focus', 'blur']) document.addEventListener(t, e => { if (e.target.localName === 'input') { tell(t, e); if (t === 'focus' && e.target.id === 'len') e.target.select(); } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.localName === 'input') e.target.blur(); });
  const lock = document.getElementById('lock'); for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave']) lock.addEventListener(t, e => tell(t, e)); lock.addEventListener('contextmenu', e => e.preventDefault());
  send('tree', JSON.stringify(nodes));
})();
