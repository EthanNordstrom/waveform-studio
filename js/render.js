// Drawing: layout, cached waveform tiles, background and every frame of the video
'use strict';

// ---------- layout ----------
const spb = () => 60 / S.bpm;
const anchorN = () => { const B = 4 * spb(); return ((anchor % B) + B) % B; };
function lay(){
  const W = cv.width, H = cv.height, s = Math.min(W, H) / 1080, cy = H * S.waveY, half = H * S.waveH / 2;
  const amp = half * (S.style === 'ref' ? .71 : S.style === 'mm' ? .94 : (S.showNums && S.rotNums ? .78 : .92));
  return {W, H, s, cy, half, top: cy - half, bot: cy + half, amp, px: W * S.playX, pps: W / (S.beats * spb())};
}

// ---------- tiles: the waveform is drawn once into strips, then slid along each frame ----------
const tiles = new Map(); let tileKey = '';
const scratch = document.createElement('canvas'), sg = scratch.getContext('2d');
function tileKeyNow(Lo){ return [S.style === 'ref' ? anchorN().toFixed(4) : 0, Lo.W, Lo.H, Lo.pps.toFixed(5), Lo.amp.toFixed(2), S.mode, S.style, S.cLow, S.cMid, S.cHigh, S.pastel, S.contrast, S.gainV, S.soft, S.barPx, S.fill, S.core, A && A.n].join('|'); }
function sample(f0, span, out){
  const n = A.n;
  if (span <= 1){
    const i = Math.floor(f0), t = f0 - i;
    if (i < 0 || i >= n - 1){ out[0] = out[1] = out[2] = out[3] = out[4] = 0; return; }
    out[0] = A.peak[i] + (A.peak[i+1] - A.peak[i]) * t; out[1] = A.low[i] + (A.low[i+1] - A.low[i]) * t;
    out[2] = A.mid[i] + (A.mid[i+1] - A.mid[i]) * t;    out[3] = A.high[i] + (A.high[i+1] - A.high[i]) * t;
    out[4] = A.rms[i] + (A.rms[i+1] - A.rms[i]) * t;
    return;
  }
  let p = 0, l = 0, m = 0, h = 0, r = 0; const a = Math.max(0, Math.floor(f0)), z = Math.min(n, Math.ceil(f0 + span));
  for (let j = a; j < z; j++){ if (A.peak[j] > p) p = A.peak[j]; if (A.low[j] > l) l = A.low[j]; if (A.mid[j] > m) m = A.mid[j]; if (A.high[j] > h) h = A.high[j]; if (A.rms[j] > r) r = A.rms[j]; }
  out[0] = p; out[1] = l; out[2] = m; out[3] = h; out[4] = r;
}
function renderTile(i, Lo){
  const TH = 2 * Math.ceil(Lo.amp + PAD), mid = TH / 2, w = TW + 2 * PAD;
  if (scratch.width !== w || scratch.height !== TH){ scratch.width = w; scratch.height = TH; }
  sg.clearRect(0, 0, w, TH);
  const v = [0,0,0,0,0], fpp = A.fps / Lo.pps, bars = S.style === 'bars', bw = Math.max(2, S.barPx * Lo.s), on = Math.max(1, bw * S.fill);
  let lastBar = null, cache = null; const an = anchorN();
  for (let c = 0; c < w; c++){
    const gx = i * TW + c - PAD;
    if (S.style === 'mm'){
      // detailed: each pixel column shows the real highest and lowest sample in its slice of time
      const t0c = gx / Lo.pps, t1c = (gx + 1) / Lo.pps; if (t0c < 0 || t0c * A.fps >= A.n) continue;
      const h0 = t0c * A.hr, h1 = t1c * A.hr; let mx = -1, mn = 1;
      if (h1 - h0 < 1){ const i = Math.floor(h0), f = h0 - i; if (i + 1 >= A.nh) continue; mx = A.hmx[i] + (A.hmx[i+1] - A.hmx[i]) * f; mn = A.hmn[i] + (A.hmn[i+1] - A.hmn[i]) * f; }
      else { for (let k = Math.floor(h0), e = Math.min(A.nh, Math.ceil(h1)); k < e; k++){ if (A.hmx[k] > mx) mx = A.hmx[k]; if (A.hmn[k] < mn) mn = A.hmn[k]; } }
      sample(t0c * A.fps, fpp, v);
      // draw exactly from the lowest to the highest sample (a slice that stays above zero doesn't touch the centre)
      const col = colorOf(P, v[1], v[2], v[3], v[0]), G = S.gainV, yt = Math.max(-Lo.amp, Math.min(Lo.amp, mx * Lo.amp * G)), yb = Math.max(-Lo.amp, Math.min(Lo.amp, mn * Lo.amp * G));
      sg.fillStyle = css(col); sg.fillRect(c, mid - yt, 1, Math.max(1, yt - yb));
      continue;
    }
    if (S.style === 'ref'){
      // the example: full-height columns whose opacity pulses on every 16th note (70% stripe, 30% pale gap),
      // each stripe made of thin wavy sub-lines with slightly ragged tops
      const f0 = gx * fpp; if (f0 < 0 || f0 >= A.n) continue;
      sample(f0, fpp, v);
      const q = spb() / 4, tc = gx / Lo.pps - an, fr = tc / q - Math.floor(tc / q);
      const win = fr < .7 ? .78 + .22 * Math.sin(Math.PI * fr / .7) : .36;
      const hatch = .8 + .2 * Math.cos(2 * Math.PI * gx / (7 * Lo.s));
      const sub = Math.floor(gx / (2.5 * Lo.s)), rnd = Math.sin(sub * 12.9898 + 4.1) * 43758.5453, jit = 1 + .07 * ((rnd - Math.floor(rnd)) * 2 - 1);
      colAlpha = win * hatch; colJit = jit;
      column(sg, P, c, mid, Lo.amp, v, S.gainV);
      continue;
    }
    if (bars){
      const bi = Math.floor(gx / bw); if (gx - bi * bw >= on) continue;
      if (bi !== lastBar){ lastBar = bi; const f0 = bi * bw * fpp; if (f0 < 0 || f0 >= A.n){ cache = null; continue; } sample(f0, Math.max(1.0001, bw * fpp), v); cache = v.slice(); }
      if (!cache) continue;
      column(sg, P, c, mid, Lo.amp, cache, S.gainV);
    } else {
      const f0 = gx * fpp; if (f0 < 0 || f0 >= A.n) continue;
      sample(f0, fpp, v); column(sg, P, c, mid, Lo.amp, v, S.gainV);
    }
  }
  const t = document.createElement('canvas'); t.width = TW; t.height = TH;
  const tg = t.getContext('2d');
  if (S.soft > 0 && S.style !== 'mm') tg.filter = 'blur(' + (S.soft * Lo.s).toFixed(2) + 'px)'; // the detailed style stays crisp
  tg.drawImage(scratch, -PAD, 0); tg.filter = 'none';
  return t;
}
function getTile(i, Lo){ let t = tiles.get(i); if (!t){ t = renderTile(i, Lo); tiles.set(i, t); } return t; }

// ---------- cached background and overview ----------
let bgC = null;
function background(W, H){
  const key = [W, H, S.cBg, S.vignette].join('|');
  if (bgC && bgC.key === key) return bgC.c;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const o = c.getContext('2d');
  o.fillStyle = S.cBg; o.fillRect(0, 0, W, H);
  const lum0 = hex(S.cBg).reduce((a, b) => a + b, 0) / 3;
  if (S.vignette && lum0 > 40){ // a dark ground stays pure black
    const base = hex(S.cBg), light = lum0 > 128;
    // same light falloff as the example in both themes: brightest upper middle-right, darker toward the edges
    const gr = o.createRadialGradient(W * .66, H * .2, 0, W * .66, H * .2, Math.hypot(W, H) * .78);
    gr.addColorStop(0, toHex(lerp(base, light ? WHITE : [62,58,76], light ? .3 : .45))); gr.addColorStop(.55, toHex(base)); gr.addColorStop(1, toHex(lerp(base, [0,0,0], light ? .045 : .35)));
    o.fillStyle = gr; o.fillRect(0, 0, W, H);
    // very faint screen-reflection arcs
    o.strokeStyle = light ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.008)'; o.lineWidth = 8 * Math.min(W, H) / 1080;
    for (let i = 0; i < 7; i++){ const r = Math.hypot(W, H) * (.62 + i * .055); o.beginPath(); o.arc(W * 1.25, -H * .32, r, Math.PI * .5, Math.PI * 1.05); o.stroke(); o.beginPath(); o.arc(W * 1.3, H * 1.45, r * .9, Math.PI * .95, Math.PI * 1.45); o.stroke(); }
  }
  bgC = {key, c}; return c;
}
let ov = null;
function overviewImg(w, h){
  const key = [w, h, tileKey].join('|');
  if (ov && ov.key === key) return ov.c;
  const c = document.createElement('canvas'); c.width = w; c.height = Math.ceil(h); const o = c.getContext('2d'), v = [0,0,0,0,0];
  for (let x = 0; x < w; x++){ sample(x / w * A.n, A.n / w, v); column(o, P, x, h / 2, h / 2, v, 1); }
  ov = {key, c}; return c;
}

// ---------- frame drawing ----------
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t/60), s = t - m*60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
function draw(t, prefetch){
  const Lo = lay(), {W, H, s, cy, top, bot, px, pps} = Lo;
  g.drawImage(background(W, H), 0, 0);
  g.save();
  if (S.tilt){ g.translate(W / 2, H / 2); g.rotate(S.tilt * Math.PI / 180); g.translate(-W / 2, -H / 2); }
  const bandH = bot - top, lw1 = Math.max(1, 4.3 * s);
  // full-width lane lines repeat every band height (the example shows one above the band as well)
  const lanes = []; for (let y = top - Math.floor(top / bandH) * bandH; y < H + bandH; y += bandH) lanes.push(y);
  if (S.showFrame){ g.fillStyle = S.cFrame || S.cGrid; for (const y of [top, bot]) g.fillRect(-40, y - lw1 / 2, W + 80, lw1); } // just the two lines around the waveform

  if (A){
    const k = tileKeyNow(Lo); if (k !== tileKey){ tiles.clear(); tileKey = k; P = palette(); }
    const gx0 = t * pps - px, i0 = Math.floor(gx0 / TW), i1 = Math.floor((gx0 + W) / TW), maxI = Math.ceil(dur * pps / TW);
    g.globalAlpha = S.alpha; if (S.theme === 'dark') g.globalCompositeOperation = 'lighter'; // colours glow on the dark ground
    for (let i = Math.max(0, i0); i <= Math.min(i1, maxI); i++){ const tile = getTile(i, Lo), tx = i * TW - gx0, ty = Math.round(cy) - tile.height / 2; g.drawImage(tile, tx, ty); if (S.theme === 'dark' && S.style === 'ref') g.drawImage(tile, tx, ty); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (prefetch){
      const ahead = i1 + 1; if (ahead <= maxI && !tiles.has(ahead)) getTile(ahead, Lo);
      for (const key of tiles.keys()) if (key < i0 - 2 || key > i1 + 3) tiles.delete(key);
    }
  }

  // fixed marker overlay: a pill tick, a dash at the left edge and a dot at the right edge in every lane
  if (S.ticks){
    g.fillStyle = S.cTick || '#55535a'; g.globalAlpha = .85;
    const tw = 9.6 * s, th = .11 * bandH, tx = W * .519;
    for (const y of lanes){
      const ty = y - .304 * bandH, cyT = ty + th / 2; if (ty > H || ty + th < 0) continue;
      g.beginPath(); g.roundRect ? g.roundRect(tx - tw/2, ty, tw, th, tw/2) : g.rect(tx - tw/2, ty, tw, th); g.fill();
      g.beginPath(); g.roundRect ? g.roundRect(-10, cyT - 4*s, 10 + 24*s, 8*s, 4*s) : g.rect(0, cyT - 4*s, 24*s, 8*s); g.fill();
      g.beginPath(); g.arc(W + 2*s, cyT - .049 * bandH, 13.5*s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  // beat grid
  const b = spb(), an = anchorN(), t0 = t - px / pps, t1 = t + (W - px) / pps;
  if (S.showGrid || S.showNums){
    const k0 = Math.floor((t0 - an) / b) - 1, k1 = Math.ceil((t1 - an) / b) + 1;
    const fs = Math.round(70 * s * S.textSize), cap = fs * .71;
    g.font = '400 ' + fs + 'px Inter, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
    for (let k = k0; k <= k1; k++){
      const tb = an + k * b; if (tb < -1e-6 || tb > dur + b) continue;
      const x = px + (tb - t) * pps, down = ((k % 4) + 4) % 4 === 0;
      if (S.showGrid){
        g.fillStyle = down ? S.cDown : S.cGrid; g.globalAlpha = 1;
        const lw = Math.max(1, (down ? 6.7 : 4.6) * s);
        g.fillRect(x - lw/2, top + .045 * bandH, lw, bandH * (1 - .045 - .033));
        g.globalAlpha = 1;
      }
      if (S.showNums && down){
        const txt = String(Math.floor(k / 4) + 1 + S.barOffset), tw = g.measureText(txt).width;
        g.fillStyle = S.cText; g.textBaseline = 'bottom'; g.textAlign = 'left';
        // rotated 90 degrees anticlockwise, reading upward, glyph tops facing the bar line, as in the example
        if (S.rotNums){ g.save(); g.translate(x + 37.5*s, bot - .061 * bandH); g.rotate(-Math.PI/2); g.textBaseline = 'alphabetic'; g.fillText(txt, 0, cap); g.restore(); }
        else g.fillText(txt, x + 12*s, bot - 14*s);
      }
    }
  }
  for (const c of cues){ const x = px + (c - t) * pps; if (x > -10 && x < W + 10){ g.fillStyle = '#ff8a00'; g.fillRect(x - 2*s, top + 10*s, 4*s, bot - top - 20*s); } }

  // playhead: a red line like the example
  g.fillStyle = S.cPlay; const pw = Math.max(1.5, 5.3 * s);
  g.fillRect(px - pw/2, top + .058 * bandH, pw, bandH * (1 - .058 - .036));
  g.restore();

  if (S.textPos !== 'none' && (S.title || S.artist)){
    const fs = Math.round(64 * s * S.textSize), fa = Math.round(36 * s * S.textSize), x = W / 2;
    g.fillStyle = S.cText; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const y = S.textPos === 'top' ? Math.max(fs + 60*s, top - 240*s) : Math.min(H - fa - 70*s, bot + 200*s);
    g.font = '700 ' + fs + 'px "Inter Tight", Inter, sans-serif'; if (S.title) g.fillText(S.title, x, y, W * .9);
    g.font = '500 ' + fa + 'px Inter, sans-serif'; g.globalAlpha = .75; if (S.artist) g.fillText(S.artist, x, y + fa + 14*s, W * .9); g.globalAlpha = 1;
  }

  if (S.showOverview && A){
    const ow = Math.round(W * .86), ox = (W - ow) / 2, oh = 56 * s, oy = H - oh - 40*s, f = Math.min(1, Math.max(0, t / dur));
    g.globalAlpha = S.alpha; g.drawImage(overviewImg(ow, oh), ox, oy); g.globalAlpha = 1;
    g.fillStyle = S.cBg; g.globalAlpha = .55; g.fillRect(ox, oy, ow * f, oh); g.globalAlpha = 1;
    g.fillStyle = S.cPlay; g.fillRect(ox + ow * f - 1.5*s, oy - 6*s, 3*s, oh + 12*s);
  }
}
