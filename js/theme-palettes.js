// Light/dark theme switch, palette chips and saved presets
'use strict';

// ---------- theme and palettes ----------
function applyTheme(name){
  const T = THEMES[name]; if (!T) return;
  for (const k in T) if (k !== 'x') setField(k, T[k]);
  Object.assign(S, T.x); S.theme = name; readAll(); P = palette(); markTheme(); buildPals(); paintRanges(); save();
}
function markTheme(){ root.dataset.ui = S.theme === 'dark' ? 'dark' : 'light'; $('thLight').setAttribute('aria-pressed', S.theme === 'light'); $('thDark').setAttribute('aria-pressed', S.theme === 'dark'); }
const allPals = () => PALETTES.concat(custom);
function applyPal(id){
  const p = allPals().find(x => x.id === id); if (!p) return;
  for (const k in p.v) setField(k, p.v[k]);
  S.pal = id; readAll(); P = palette(); markPals(); save();
}
function markPals(){ uiColors(); for (const b of $('pals').children) b.setAttribute('aria-pressed', b.dataset.id === S.pal); $('delPal').disabled = !custom.some(c => c.id === S.pal); }
function chip(p){
  // a tiny live preview of each palette drawn with the loaded track
  const c = document.createElement('canvas'); c.width = 72; c.height = 28; c.style.cssText = 'width:56px;height:28px;border-radius:999px;display:block';
  const o = c.getContext('2d'); o.fillStyle = S.cBg; o.fillRect(0, 0, 72, 28);
  const Pp = palette(p.v), v = [0,0,0,0,0];
  if (A){ const f0 = Math.round(A.n * .3); for (let x = 0; x < 72; x++){ sample(f0 + x * 4, 4, v); o.globalAlpha = S.alpha; column(o, Pp, x, 14, 13, v, 1); } }
  else { const g2 = o.createLinearGradient(0, 0, 72, 0); g2.addColorStop(0, p.v.cLow); g2.addColorStop(.5, p.v.cMid); g2.addColorStop(1, p.v.cHigh); o.fillStyle = g2; o.fillRect(0, 6, 72, 16); }
  return c;
}
function buildPals(){
  const box = $('pals'); box.textContent = '';
  for (const p of allPals()){
    const b = document.createElement('button'); b.dataset.id = p.id;
    const sp = document.createElement('span'); sp.textContent = p.name;
    b.append(chip(p), sp); b.addEventListener('click', () => applyPal(p.id)); box.append(b);
  }
  markPals();
}
$('savePal').addEventListener('click', () => {
  const name = 'My preset ' + (custom.length + 1), id = 'c' + Date.now();
  custom.push({id, name, v: {mode: S.mode, cLow: S.cLow, cMid: S.cMid, cHigh: S.cHigh, pastel: S.pastel, contrast: S.contrast, core: S.core}});
  S.pal = id; buildPals(); save();
});
$('delPal').addEventListener('click', () => { custom = custom.filter(c => c.id !== S.pal); S.pal = ''; buildPals(); save(); });
$('thLight').addEventListener('click', () => applyTheme('light'));
$('thDark').addEventListener('click', () => applyTheme('dark'));
