// Shared playback and audio state
'use strict';

// ---------- state ----------
let buf = null, A = null, dur = 0, anchor = 0, cues = [], inT = 0, outT = null;
let actx = null, outNode, srcNode = null, startAt = 0, startPos = 0, pos = 0, playing = false, lastT = 0;
let exporting = null, lastBlob = null;
const dlP = (window.claude && window.claude.use) ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);

function ctx(){
  if (!actx){ actx = new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'playback'}); outNode = actx.createGain(); outNode.connect(actx.destination); }
  return actx;
}
const status = t => { const s = $('status'); s.textContent = t || ''; s.classList.toggle('on', !!t); };
const msg = t => { const m = $('msg'); m.textContent = ''; if (t instanceof Node) m.append(t); else m.textContent = t || ''; m.classList.toggle('on', !!t); };
const tick = () => new Promise(r => setTimeout(r, 0));
