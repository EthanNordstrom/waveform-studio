// Audio analysis: 3-band levels at 150 points per second, sample min/max and BPM detection
'use strict';

// ---------- analysis: 150 points per second in 3 bands ----------
async function analyze(b){
  const sr = 22050, len = Math.ceil(b.duration * sr);
  const off = new OfflineAudioContext(3, len, sr);
  const src = off.createBufferSource(); src.buffer = b;
  const mg = off.createChannelMerger(3);
  const f = (type, fr) => { const q = off.createBiquadFilter(); q.type = type; q.frequency.value = fr; q.Q.value = 0.707; return q; };
  src.connect(f('lowpass',200)).connect(f('lowpass',200)).connect(mg,0,0);
  src.connect(f('highpass',200)).connect(f('highpass',200)).connect(f('lowpass',2500)).connect(f('lowpass',2500)).connect(mg,0,1);
  src.connect(f('highpass',2500)).connect(f('highpass',2500)).connect(mg,0,2);
  mg.connect(off.destination); src.start();
  const r = await off.startRendering();
  const c0 = r.getChannelData(0), c1 = r.getChannelData(1), c2 = r.getChannelData(2);
  const chs = []; for (let c = 0; c < b.numberOfChannels; c++) chs.push(b.getChannelData(c));
  const hop = sr / FPS_A, hopO = b.sampleRate / FPS_A, n = Math.floor(len / hop);
  const low = new Float32Array(n), mid = new Float32Array(n), high = new Float32Array(n), peak = new Float32Array(n), rms = new Float32Array(n);
  for (let i = 0; i < n; i++){
    const a = Math.floor(i * hop), z = Math.min(len, Math.floor((i + 1) * hop));
    let sl = 0, sm = 0, sh = 0;
    for (let j = a; j < z; j++){ sl += c0[j]*c0[j]; sm += c1[j]*c1[j]; sh += c2[j]*c2[j]; }
    const k = Math.max(1, z - a); low[i] = Math.sqrt(sl/k); mid[i] = Math.sqrt(sm/k); high[i] = Math.sqrt(sh/k); rms[i] = Math.sqrt((sl + sm + sh) / k);
    const ao = Math.floor(i * hopO), zo = Math.min(b.length, Math.floor((i + 1) * hopO));
    let p = 0; for (const ch of chs) for (let j = ao; j < zo; j++){ const v = ch[j] < 0 ? -ch[j] : ch[j]; if (v > p) p = v; }
    peak[i] = p;
    if ((i & 4095) === 0) await tick();
  }
  const norm = (arr, q) => { const s = Float32Array.from(arr).sort(); const v = s[Math.floor((s.length - 1) * q)] || 1; for (let i = 0; i < arr.length; i++) arr[i] = Math.min(1, arr[i] / v); };
  norm(low, .995); norm(mid, .995); norm(high, .995); norm(peak, .995); norm(rms, .995);
  // fine detail like MiniMeters: true sample max and min, 1200 points per second, top and bottom kept separately
  const HR = 1200, hopH = b.sampleRate / HR, nh = Math.floor(b.length / hopH), hmx = new Float32Array(nh), hmn = new Float32Array(nh);
  const nc = chs.length;
  for (let i = 0; i < nh; i++){
    const a0 = Math.floor(i * hopH), z0 = Math.min(b.length, Math.floor((i + 1) * hopH)); let mx = -1, mn = 1;
    for (let j = a0; j < z0; j++){ let v = 0; for (let c = 0; c < nc; c++) v += chs[c][j]; v /= nc; if (v > mx) mx = v; if (v < mn) mn = v; }
    hmx[i] = mx; hmn[i] = mn;
    if ((i & 16383) === 0) await tick();
  }
  { const s2 = Float32Array.from(hmx, (v, i) => Math.max(v, -hmn[i])).sort(); const ref = s2[Math.floor((s2.length - 1) * .9995)] || 1; for (let i = 0; i < nh; i++){ hmx[i] = Math.min(1, hmx[i] / ref); hmn[i] = Math.max(-1, hmn[i] / ref); } }
  return {n, low, mid, high, peak, rms, fps: FPS_A, hr: HR, nh, hmx, hmn};
}

function detectBeat(a){
  const n = a.n, e = new Float32Array(n), o = new Float32Array(n);
  for (let i = 0; i < n; i++) e[i] = Math.log1p(20 * (a.low[i] * 1.4 + a.mid[i] + a.high[i] * .6));
  for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i-1]);
  let mean = 0; for (let i = 0; i < n; i++) mean += o[i]; mean /= n || 1;
  for (let i = 0; i < n; i++) o[i] -= mean;
  const fps = a.fps, maxLag = Math.ceil(60 * fps / 78 * 8) + 2, ac = new Float32Array(maxLag);
  for (let L = 1; L < maxLag; L++){ let s = 0; for (let i = L; i < n; i++) s += o[i] * o[i-L]; ac[L] = s; }
  const at = x => { const i = Math.floor(x), f = x - i; return i + 1 < maxLag ? ac[i] * (1-f) + ac[i+1] * f : 0; };
  let best = 120, bs = -Infinity;
  const score = b => { const P = 60 * fps / b; let s = 0; for (let k = 1; k <= 8; k++) s += at(k * P); return s; };
  for (let b = 80; b <= 185; b += 0.02){ const s = score(b) * (b > 120 ? 1.04 : 1); if (s > bs){ bs = s; best = b; } }
  // dance music: prefer the double tempo when it is nearly as strong (e.g. 87 vs 174 in drum and bass)
  if (best < 115 && score(best * 2) > 0.75 * score(best)) best *= 2;
  best = Math.abs(best - Math.round(best)) < 0.3 ? Math.round(best) : Math.round(best * 100) / 100;
  const P = 60 * fps / best; let bp = 0, bv = -Infinity;
  for (let ph = 0; ph < P; ph += 0.25){ let s = 0; for (let x = ph; x < n; x += P) s += o[Math.round(x)] || 0; if (s > bv){ bv = s; bp = ph; } }
  let bk = 0, bkv = -Infinity;
  for (let k = 0; k < 4; k++){ let s = 0; for (let x = bp + k * P; x < n; x += 4 * P) s += a.low[Math.round(x)] || 0; if (s > bkv){ bkv = s; bk = k; } }
  return {bpm: best, anchor: (bp + bk * P) / fps};
}
