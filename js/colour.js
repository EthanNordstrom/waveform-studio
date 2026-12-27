// Colour maths: palettes, band blending, per-column colour
'use strict';

// ---------- colour ----------
const hex = c => [parseInt(c.slice(1,3),16), parseInt(c.slice(3,5),16), parseInt(c.slice(5,7),16)];
const toHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const css = c => 'rgb(' + (c[0]|0) + ',' + (c[1]|0) + ',' + (c[2]|0) + ')';
const lerp = (a, b, t) => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, a[2] + (b[2]-a[2])*t];
const WHITE = [255,255,255];
let P = null;
function palette(src){
  const v = src || S;
  return {mode: v.mode, cl: hex(v.cLow), cm: hex(v.cMid), ch: hex(v.cHigh), over: hex(v.cMid).map(x => x * .7), blue: BLUE_MAP.map(hex), past: +v.pastel || 0, k: +v.contrast || 2};
}
function colorOf(Pp, l, m, h, p){
  let c;
  if (Pp.mode === 'blue'){
    c = Pp.blue[Math.max(0, Math.min(7, Math.round(h / (Math.max(l, m, h) + 1e-6) * 7)))];
  } else {
    const k = Pp.k, wl = Math.pow(l, k), wm = Math.pow(m, k), wh = Math.pow(h, k) * 1.15, s = wl + wm + wh || 1;
    if (Pp.mode === 'rgb'){
      // additive mix normalised so the brightest channel is full, like rekordbox's RGB waveform
      const r = Pp.cl[0]*wl + Pp.cm[0]*wm + Pp.ch[0]*wh, gg = Pp.cl[1]*wl + Pp.cm[1]*wm + Pp.ch[1]*wh, b = Pp.cl[2]*wl + Pp.cm[2]*wm + Pp.ch[2]*wh;
      const mx = Math.max(r, gg, b) || 1, br = 255 / mx * (S.style === 'ref' ? .84 + .06 * Math.min(1, p) : .74 + .26 * Math.min(1, p));
      c = [r * br, gg * br, b * br];
      const avg = (c[0] + c[1] + c[2]) / 3; c = c.map(x => Math.max(0, Math.min(255, avg + (x - avg) * 1.35)));
    } else c = [(Pp.cl[0]*wl + Pp.cm[0]*wm + Pp.ch[0]*wh)/s, (Pp.cl[1]*wl + Pp.cm[1]*wm + Pp.ch[1]*wh)/s, (Pp.cl[2]*wl + Pp.cm[2]*wm + Pp.ch[2]*wh)/s];
  }
  return Pp.past ? lerp(c, WHITE, Pp.past) : c;
}
// draw one waveform column (used by tiles, overview and palette chips)
function column(o, Pp, x, mid, amp, v, G){
  const [p, l, m, h] = v;
  if (Pp.mode === 'band3'){
    const hl = Math.min(amp, l * amp * G), hm = Math.min(amp, m * amp * .8 * G), hh = Math.min(amp, h * amp * .42 * G);
    if (hl > hm){ o.fillStyle = css(Pp.cl); o.fillRect(x, mid - hl, 1, 2 * hl); o.fillStyle = css(Pp.over); o.fillRect(x, mid - hm, 1, 2 * hm); }
    else { o.fillStyle = css(Pp.cm); o.fillRect(x, mid - hm, 1, 2 * hm); o.fillStyle = css(Pp.over); o.fillRect(x, mid - hl, 1, 2 * hl); }
    o.fillStyle = css(Pp.past ? lerp(Pp.ch, WHITE, Pp.past) : Pp.ch); o.fillRect(x, mid - hh, 1, 2 * hh);
  } else if (S.style === 'ref'){
    // as measured from the example: a light outer body (peaks) and a stronger inner body (loudness),
    // mirror-symmetric, clipped flat at the top, fading toward the tips
    const col = colorOf(Pp, l, m, h, p), a = Math.min(amp, p * amp * G * 1.12) * colJit;
    o.fillStyle = css(col);
    const body = (hh, al) => { if (hh <= 0) return; for (const [u0, u1, k] of TIPS){ o.globalAlpha = al * k; const y0 = hh * u0, y1 = hh * u1; o.fillRect(x, mid - y1, 1, y1 - y0); o.fillRect(x, mid + y0, 1, y1 - y0); } };
    body(a, Math.min(1, .95 * colAlpha)); o.globalAlpha = 1;
  } else {
    const col = colorOf(Pp, l, m, h, p), a = Math.min(amp, p * amp * G);
    o.fillStyle = css(col); o.fillRect(x, mid - a, 1, 2 * a + 1);
    if (S.core){ const hc = Math.min(a, h * amp * .5 * G); o.fillStyle = css(lerp(col, WHITE, .55)); o.fillRect(x, mid - hc, 1, 2 * hc); }
  }
}

const TIPS = [[0, .5, 1], [.5, .7, .93], [.7, .85, .78], [.85, 1, .5]];
let colAlpha = 1, colJit = 1;
