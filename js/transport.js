// Playback with a smooth audio clock (play, pause, seek, frame loop)
'use strict';

// ---------- transport with a smooth audio clock ----------
function clock(){
  const ts = actx.getOutputTimestamp ? actx.getOutputTimestamp() : null;
  if (ts && ts.contextTime > 0 && ts.performanceTime > 0) return ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
  return actx.currentTime - (actx.outputLatency || actx.baseLatency || 0);
}
const now = () => playing ? Math.max(startPos, clock() - startAt) : pos;
function play(){
  if (!buf || playing) return;
  ctx(); actx.resume();
  if (pos >= dur - 0.01) pos = 0;
  srcNode = actx.createBufferSource(); srcNode.buffer = buf; srcNode.connect(outNode);
  const when = actx.currentTime + 0.03; srcNode.start(when, pos); startAt = when - pos; startPos = pos; lastT = pos;
  playing = true; $('play').classList.add('playing');
}
function pause(){
  if (!playing) return;
  pos = Math.min(dur, now()); try { srcNode.stop(); } catch(e){} srcNode.disconnect(); srcNode = null; playing = false; $('play').classList.remove('playing'); root.style.setProperty('--beat', 0);
}
function seek(t){ const was = playing; pause(); pos = Math.max(0, Math.min(dur, t)); if (was) play(); }

let fc = 0, fcT = performance.now(), scrubbing = false;
function frame(){
  requestAnimationFrame(frame);
  if (exporting && exporting.offline) return;
  let t = now();
  if (playing){ if (t < lastT && lastT - t < 0.05) t = lastT; lastT = t; }
  if (playing && t >= (exporting ? exporting.end : dur)){ if (exporting) finishLive(); else { pause(); pos = dur; } t = now(); }
  draw(t + (exporting ? 0 : S.sync / 1000), true);
  $('time').textContent = fmt(t) + ' / ' + fmt(dur);
  if (!scrubbing) $('scrub').value = t;
  const k = Math.floor((t - anchorN()) / spb() + 1e-6);
  setTxt('pos', 'Bar ' + (Math.floor(k / 4) + 1 + S.barOffset) + '.' + ((((k % 4) + 4) % 4) + 1));
  if (playing && !exporting){ const ph = (t - anchorN()) / spb(); const fr = ph - Math.floor(ph); const bt = Math.pow(1 - fr, 3); if (Math.abs(bt - lastBeat) > .02){ lastBeat = bt; root.style.setProperty('--beat', bt.toFixed(3)); } }
  if (!scrubbing && dur) { const pc = (t / dur * 100).toFixed(1) + '%'; if (pc !== lastPc){ lastPc = pc; $('scrub').style.setProperty('--p', pc); } }
  updStats();
  fc++; const pn = performance.now(); if (pn - fcT > 1000){ $('fpsm').textContent = playing ? Math.round(fc * 1000 / (pn - fcT)) + ' fps' : ''; fc = 0; fcT = pn; }
  if (exporting){ const p = (t - exporting.start) / (exporting.end - exporting.start); status('Recording ' + Math.round(Math.max(0, Math.min(1, p)) * 100) + '% (keep this tab visible)'); }
}
