// UI helpers: stat chips, slider value pills and the right-click value editor
'use strict';

// ---------- redesigned UI helpers ----------
const root = document.documentElement;
let lastBeat = -1, lastPc = '', txtCache = {};
function setTxt(id, v){ if (txtCache[id] !== v){ txtCache[id] = v; $(id).textContent = v; } }
function paintRange(el){ if (!el || el.type !== 'range') return; const mn = +el.min || 0, mx = +el.max || 1; el.style.setProperty('--p', ((+el.value - mn) / (mx - mn) * 100) + '%'); const o = el._val; if (o){ const t = showVal(el.id, +el.value); if (o.textContent !== t) o.textContent = t; } }
// how each slider's value is shown: multiplier, decimals, unit
const VFMT = {pastel:[100,0,'%'], contrast:[1,1,''], alpha:[100,0,'%'], beats:[1,1,' beats'], gainV:[1,2,'×'], barPx:[1,0,' px'], fill:[100,0,'%'], soft:[1,2,''], waveH:[100,1,'%'], waveY:[100,1,'%'], playX:[100,1,'%'], tilt:[1,2,'°'], textSize:[1,2,'×']};
const vf = id => VFMT[id] || [1, 2, ''];
const showVal = (id, v) => { const [m, d, u] = vf(id); return (+(v * m).toFixed(d)).toString() + u; };
const editNum = (id, v) => { const [m, d] = vf(id); return (+(v * m).toFixed(Math.max(d, 1) + 1)).toString(); };
const RANGES = [...document.querySelectorAll('label input[type=range]')];
for (const el of RANGES){
  const w = document.createElement('div'); w.className = 'rng'; el.replaceWith(w);
  const o = document.createElement('output'); o.className = 'val'; o.title = 'Right-click to type a value'; w.append(el, o); el._val = o;
  const open = e => { e.preventDefault(); e.stopPropagation(); openEditor(el); };
  el.addEventListener('contextmenu', open); o.addEventListener('contextmenu', open); o.addEventListener('dblclick', open);
  o.addEventListener('click', e => e.preventDefault());
}
let edEl = null;
function edBar(){ if (!edEl) return; const [m] = vf(edEl.id), v = parseFloat($('veIn').value.replace(',', '.')) / m, mn = +edEl.min, mx = +edEl.max; $('veBar').style.setProperty('--p', isFinite(v) ? Math.max(0, Math.min(100, (v - mn) / (mx - mn) * 100)) + '%' : '0%'); }
function openEditor(el){
  edEl = el; const [m, , u] = vf(el.id), lab = el.closest('label');
  $('veName').textContent = lab ? lab.firstChild.textContent.trim() : el.id;
  $('veRange').textContent = showVal(el.id, +el.min) + ' to ' + showVal(el.id, +el.max);
  $('veUnit').textContent = u.trim(); $('veIn').value = editNum(el.id, +el.value); edBar();
  const ed = $('vedit'), r = el._val.getBoundingClientRect(), W = 260, H = 190;
  let x = r.right - W, y = r.bottom + 10; if (y + H > innerHeight - 8) y = r.top - H - 10; x = Math.max(8, Math.min(innerWidth - W - 8, x)); y = Math.max(8, y);
  ed.style.left = x + 'px'; ed.style.top = y + 'px'; ed.style.transformOrigin = (r.left + r.width / 2 - x) + 'px ' + (r.top + r.height / 2 - y) + 'px';
  el._val.classList.add('editing'); $('vscrim').classList.add('on');
  ed.classList.remove('on'); void ed.offsetWidth; ed.classList.add('on');
  setTimeout(() => { $('veIn').focus(); $('veIn').select(); }, 30);
}
function closeEditor(){ if (!edEl) return; edEl._val.classList.remove('editing'); $('vedit').classList.remove('on'); $('vscrim').classList.remove('on'); edEl = null; }
function setRangeVal(el, v){
  v = Math.max(+el.min, Math.min(+el.max, v));
  // allow values finer than the slider's step when typed
  el.step = 'any'; el.value = v; el.dispatchEvent(new Event('input', {bubbles: true}));
  el._val.classList.remove('bump'); void el._val.offsetWidth; el._val.classList.add('bump');
}
function commitEditor(){
  if (!edEl) return; const [m] = vf(edEl.id), v = parseFloat($('veIn').value.replace(',', '.'));
  if (!isFinite(v)){ const ed = $('vedit'); ed.classList.remove('shake'); void ed.offsetWidth; ed.classList.add('shake'); return; }
  setRangeVal(edEl, v / m); closeEditor();
}
function stepEditor(dir, big){ if (!edEl) return; const [m] = vf(edEl.id), st = (+edEl.step || .01) * (big ? 10 : 1); let v = parseFloat($('veIn').value) / m; if (!isFinite(v)) v = +edEl.value; v = Math.max(+edEl.min, Math.min(+edEl.max, v + dir * st)); $('veIn').value = editNum(edEl.id, v); edBar(); setRangeVal(edEl, v); }
$('veIn').addEventListener('input', edBar);
$('veIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') commitEditor(); else if (e.key === 'Escape') closeEditor(); else if (e.key === 'ArrowUp' || e.key === 'ArrowDown'){ e.preventDefault(); stepEditor(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey); } });
$('veUp').addEventListener('click', () => stepEditor(1)); $('veDn').addEventListener('click', () => stepEditor(-1));
$('veOk').addEventListener('click', commitEditor);
$('veDef').addEventListener('click', () => { if (!edEl) return; const d = +DEFAULTS[edEl.id]; $('veIn').value = editNum(edEl.id, d); edBar(); setRangeVal(edEl, d); });
$('vscrim').addEventListener('click', closeEditor);
$('vscrim').addEventListener('contextmenu', e => { e.preventDefault(); closeEditor(); });

function paintRanges(){ document.querySelectorAll('input[type=range]').forEach(paintRange); }
function uiColors(){ root.style.setProperty('--c1', S.cLow); root.style.setProperty('--c2', S.cMid); root.style.setProperty('--c3', S.cHigh); }
function updStats(){
  setTxt('statBpm', (+S.bpm || 0) + ' BPM');
  setTxt('statLen', fmt(dur).replace(/\.\d$/, ''));
  setTxt('statOut', S.size.replace('x', '×') + ' · ' + S.fps + ' fps');
  const p = allPals().find(x => x.id === S.pal); setTxt('statLook', p ? p.name : 'Custom');
  setTxt('stageName', S.title || 'Untitled');
}
