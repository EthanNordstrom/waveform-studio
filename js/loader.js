// Loading audio files and the built-in demo loop
'use strict';

// ---------- loading ----------
async function loadBuffer(b, name){
  pause(); buf = b; dur = b.duration; pos = 0; cues = []; inT = 0; outT = null; A = null; tiles.clear(); tileKey = '';
  $('scrub').max = dur; updRange();
  status('Analysing frequencies…'); await tick();
  A = await analyze(b);
  status('Finding the beat…'); await tick();
  const d = detectBeat(A); $('bpm').value = d.bpm; anchor = d.anchor; readAll();
  if (name != null){ $('title').value = name; S.title = name; }
  status(''); save(); buildPals();
}
async function loadFile(file){
  if (!file || exporting) return;
  msg(''); status('Decoding ' + file.name + '…');
  try { const b = await ctx().decodeAudioData(await file.arrayBuffer()); await loadBuffer(b, file.name.replace(/\.[^.]+$/, '')); }
  catch(e){ status(''); msg('Could not read that file. Try MP3, WAV, FLAC or M4A.'); }
}

async function demo(){
  const sr = 44100, bpm = 174, b = 60 / bpm, bars = 16, D = bars * 4 * b + 0.5;
  const o = new OfflineAudioContext(2, Math.ceil(sr * D), sr);
  const nb = o.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
  const out = o.createGain(); out.gain.value = .9;
  // loud, clipped master like a finished drum and bass track
  const sh = o.createWaveShaper(), cu = new Float32Array(2048); for (let i = 0; i < 2048; i++){ const x = i / 1023.5 - 1; cu[i] = Math.tanh(3 * x) * .9; } sh.curve = cu;
  out.connect(sh).connect(o.destination);
  const env = (t, v, len) => { const q = o.createGain(); q.gain.setValueAtTime(0.0001, t); q.gain.exponentialRampToValueAtTime(v, t + .004); q.gain.exponentialRampToValueAtTime(0.0001, t + len); return q; };
  const kick = t => { const s = o.createOscillator(); s.frequency.setValueAtTime(160, t); s.frequency.exponentialRampToValueAtTime(42, t + .12); s.connect(env(t, 1, .35)).connect(out); s.start(t); s.stop(t + .4); };
  const noise = (t, len, type, f, v) => { const s = o.createBufferSource(); s.buffer = nb; const fl = o.createBiquadFilter(); fl.type = type; fl.frequency.value = f; s.connect(fl).connect(env(t, v, len)).connect(out); s.start(t, Math.random() * .5); s.stop(t + len + .05); };
  const tone = (t, len, f, type, v, lp) => { const s = o.createOscillator(); s.type = type; s.frequency.value = f; const fl = o.createBiquadFilter(); fl.frequency.value = lp; const q = o.createGain(); q.gain.setValueAtTime(v, t); q.gain.setTargetAtTime(0, t + len - .05, .02); s.connect(fl).connect(q).connect(out); s.start(t); s.stop(t + len + .1); };
  const notes = [55, 55, 49, 52];
  for (let bar = 0; bar < bars; bar++){
    const T = bar * 4 * b, f = notes[bar % 4], drop = bar >= 4;
    tone(T, 4 * b, f, 'sine', drop ? .6 : .25, 300);
    if (!drop){ tone(T, 4 * b, f * 4, 'triangle', .12, 1500); tone(T, 4 * b, f * 8, 'triangle', .1, 5000); }
    for (let e = 0; e < 16; e++) noise(T + e * b / 4, .045, 'highpass', 7000, drop ? (e % 2 ? .25 : .4) : .1 + bar * .03);
    if (drop){
      kick(T); kick(T + 2.5 * b);
      for (const q of [1, 3]){ noise(T + q * b, .22, 'bandpass', 1900, 1); tone(T + q * b, .08, 190, 'triangle', .5, 2000); }
      tone(T, 4 * b, f * 2, 'sawtooth', .16, 800); tone(T, 4 * b, f * 2.02, 'sawtooth', .16, 800);
    }
  }
  await loadBuffer(await o.startRendering(), null);
  anchor = 0; save();
}
