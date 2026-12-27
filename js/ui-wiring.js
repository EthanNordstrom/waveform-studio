// Hooks the controls, keyboard shortcuts, scrubbing and drag-and-drop up to the app
'use strict';

// ---------- UI wiring ----------
function fit(){ const st = $('stage'), cs = getComputedStyle(st), aw = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), k = Math.max(0.01, Math.min(aw / cv.width, ah / cv.height)); cv.style.width = Math.floor(cv.width * k) + 'px'; cv.style.height = Math.floor(cv.height * k) + 'px'; }
const stageRO = new ResizeObserver(fit); stageRO.observe($('stage'));
function applySize(){ const [w, h] = S.size.split('x').map(Number); if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; } fit(); }
function updRange(){ $('rangeTxt').textContent = 'In ' + fmt(inT) + ', Out ' + (outT == null ? 'end of track' : fmt(outT)); }
const PAL_FIELDS = new Set(['mode','cLow','cMid','cHigh','pastel','contrast','core']);
for (const f of FIELDS){
  $(f).addEventListener('input', () => {
    readAll(); P = palette();
    if (PAL_FIELDS.has(f) && S.pal){ const c = custom.find(x => x.id === S.pal); if (c) c.v[f] = S[f]; else { S.pal = ''; markPals(); } }
    if (f === 'size'){
      applySize();
      const portrait = cv.height > cv.width; setField('waveH', portrait ? (cv.height / cv.width > 1.5 ? .336 : .42) : .5); setField('waveY', portrait ? (cv.height / cv.width > 1.5 ? .567 : .55) : .5);
      setField('beats', portrait ? 7.9 : 12); readAll();
    }
    paintRange($(f)); save();
  });
}
$('file').addEventListener('change', e => loadFile(e.target.files[0]));
$('play').addEventListener('click', () => { if (exporting) return; playing ? pause() : play(); });
$('rec').addEventListener('click', () => exporting ? cancelExport() : startExport());
$('scrub').addEventListener('input', e => { if (exporting) return; scrubbing = true; seek(+e.target.value); });
$('scrub').addEventListener('change', () => scrubbing = false);
const setBpm = v => { $('bpm').value = Math.round(v * 100) / 100; readAll(); save(); };
$('half').addEventListener('click', () => setBpm(S.bpm / 2));
$('dbl').addEventListener('click', () => setBpm(S.bpm * 2));
$('redetect').addEventListener('click', () => { if (!A) return; const d = detectBeat(A); anchor = d.anchor; setBpm(d.bpm); });
$('nudgeL').addEventListener('click', () => { anchor -= .005; });
$('nudgeR').addEventListener('click', () => { anchor += .005; });
$('downHere').addEventListener('click', () => { anchor = now(); });
$('setIn').addEventListener('click', () => { inT = now(); if (outT != null && outT <= inT) outT = null; $('useRange').checked = true; readAll(); updRange(); });
$('setOut').addEventListener('click', () => { const t = now(); if (t > inT){ outT = t; $('useRange').checked = true; readAll(); updRange(); } });

let drag = null;
cv.addEventListener('pointerdown', e => {
  if (!buf || exporting) return;
  const r = cv.getBoundingClientRect(), k = cv.width / r.width;
  if (S.showOverview){
    const s = Math.min(cv.width, cv.height) / 1080, ow = cv.width * .86, ox = (cv.width - ow) / 2, oy = cv.height - 96 * s;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    if (y > oy - 10*s && x > ox && x < ox + ow){ seek((x - ox) / ow * dur); return; }
  }
  drag = {x: e.clientX, t: now(), k, was: playing}; pause(); cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => { if (!drag) return; const pps = cv.width / (S.beats * spb()); pos = Math.max(0, Math.min(dur, drag.t - (e.clientX - drag.x) * drag.k / pps)); });
const endDrag = () => { if (!drag) return; const w = drag.was; drag = null; if (w) play(); };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);

addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
  if (exporting) return;
  if (e.code === 'Space'){ e.preventDefault(); playing ? pause() : play(); }
  else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.type !== 'range'){
    e.preventDefault(); const b = spb() * (e.shiftKey ? 4 : 1), an = anchorN(), d = e.key === 'ArrowRight' ? 1 : -1;
    seek(an + (Math.round((now() - an) / b) + d) * b);
  }
  else if (e.key === 'c' || e.key === 'C'){ const t = now(), i = cues.findIndex(c => Math.abs(c - t) < .1); if (i >= 0) cues.splice(i, 1); else cues.push(t); }
  else if (e.key === 'Home') seek(0);
});
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('dragging'); const f = e.dataTransfer.files[0]; if (f) loadFile(f); });
