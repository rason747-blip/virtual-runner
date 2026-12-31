// 시험용: 누르려는 것이 닫힌 창 안에 있으면 사람처럼 그 줄을 눌러 열고, 창 밖에 있으면 열린 창을 확인으로 닫은 뒤 누른다
module.exports = p => {
  const q = (s, w) => s.split(' >> ')[0], go = async s => {
    if (typeof s !== 'string' || /^(text|xpath)=|>>/.test(s)) return; let r; const click = p.click0;
    const look = () => p.evaluate(s => { let e; try { e = document.querySelector(s); } catch { return null; } if (!e || document.getElementById('setup')?.hidden || !document.getElementById('guide')?.hidden) return null;
      const box = e.closest('.pop'), open = document.querySelector('.pop:not([hidden])'); return { ends: !!e.closest('header .ends'), want: box?.hidden && !document.getElementById('r' + box.id.slice(1)).hidden ? box.id.slice(1) : '', shut: open && open !== box ? open.id.slice(1) : '' }; }, s).catch(() => null);
    r = await look(); if (!r) return; if (r.shut) { await click('#o' + r.shut); await p.waitForTimeout(120); } if (r.want) { await click('#r' + r.want); await p.waitForTimeout(380); } return r;
  };
  p.click0 = p.click.bind(p); p.click = async (s, ...a) => { const r = await go(s); return r?.ends ? p.evaluate(s => document.querySelector(s).click(), s) : p.click0(s, ...a); };
  for (const k of ['fill', 'press', 'tap', 'dblclick', 'hover']) { const f = p[k].bind(p); p[k] = async (s, ...a) => { await go(s); return f(s, ...a); }; }
  const L = p.locator.bind(p); p.locator = (s, ...a) => { const l = L(s, ...a); for (const k of ['click', 'dblclick', 'fill', 'press', 'boundingBox', 'screenshot', 'scrollIntoViewIfNeeded']) { const f = l[k].bind(l); l[k] = async (...z) => { await go(s); return f(...z); }; } return l; };
  p.reveal = go; return p;
};
