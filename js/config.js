// Constants, themes, built-in palettes and saved settings (localStorage)
'use strict';

const $ = id => document.getElementById(id);
const cv = $('cv'), g = cv.getContext('2d', {alpha: false});
const FPS_A = 150;            // rekordbox stores 150 waveform points per second
const TW = 1024, PAD = 24;    // tile width and blur padding
const BLUE_MAP = ['#006890','#0088b0','#00a8e8','#00b8d8','#78b8d8','#88c0e8','#88c0e8','#c8e0e8'];

const THEMES = {
  // light = measured from the example video
  light: {cBg:'#e1dfe4', cGrid:'#a4a1aa', cDown:'#e0b030', cPlay:'#c8141e', cText:'#2e2d33', alpha:.85, x:{cFrame:'#c3c1c8', cTick:'#55535a'}},
  // dark = the example's look at night: same layout and palette, deep lavender-black ground
  dark:  {cBg:'#000000', cGrid:'#3c3c42', cDown:'#e0b030', cPlay:'#ff2a36', cText:'#d8d8de', alpha:.92, x:{cFrame:'#2a2a2f', cTick:'#8d8a96'}},
};
const PALETTES = [
  {id:'rb',     name:'Example RGB',   v:{mode:'rgb',   cLow:'#e8101a', cMid:'#18c76a', cHigh:'#2050e0', pastel:0,   contrast:3,   core:false}},
  {id:'mm',     name:'MiniMeters',    v:{mode:'blend', cLow:'#3cc8ff', cMid:'#a58cff', cHigh:'#ff6be8', pastel:.06, contrast:1.6, core:false}},
  {id:'refpink',name:'Example pink',  v:{mode:'rgb',   cLow:'#e0285a', cMid:'#f2c14e', cHigh:'#5b4be0', pastel:0,   contrast:2,   core:false}},
  {id:'pastel', name:'Pastel',        v:{mode:'rgb',   cLow:'#7d97ff', cMid:'#ff86ad', cHigh:'#7ff0c0', pastel:.14, contrast:2.2, core:false}},
  {id:'candy',  name:'Candy',         v:{mode:'rgb',   cLow:'#5f5cff', cMid:'#ff3fae', cHigh:'#3fe4ff', pastel:.05, contrast:2.4, core:false}},
  {id:'sunset', name:'Sunset',        v:{mode:'rgb',   cLow:'#7a35ff', cMid:'#ff3355', cHigh:'#ffbf2e', pastel:0,   contrast:2.4, core:false}},
  {id:'acid',   name:'Acid',          v:{mode:'rgb',   cLow:'#2f4fff', cMid:'#ff2e7e', cHigh:'#c4ff2e', pastel:0,   contrast:2.4, core:false}},
  {id:'ocean',  name:'Ocean',         v:{mode:'rgb',   cLow:'#1b3dff', cMid:'#00b4ff', cHigh:'#9dfff0', pastel:0,   contrast:2,   core:true}},
  {id:'mono',   name:'Ice',           v:{mode:'rgb',   cLow:'#3a4a66', cMid:'#8ea4c8', cHigh:'#ffffff', pastel:.05, contrast:2,   core:true}},
  {id:'band3',  name:'3-Band classic',v:{mode:'band3', cLow:'#2053d9', cMid:'#f2aa3c', cHigh:'#ffffff', pastel:0,   contrast:2,   core:false}},
  {id:'blue',   name:'Blue classic',  v:{mode:'blue',  cLow:'#2053d9', cMid:'#00a8e8', cHigh:'#c8e0e8', pastel:0,   contrast:2,   core:false}},
];
let custom = [];
const FIELDS = ['bpm','barOffset','showGrid','showNums','rotNums','mode','style','cBg','cLow','cMid','cHigh','cGrid','cDown','cPlay','cText','pastel','contrast','alpha','beats','gainV','soft','barPx','fill','core','size','waveH','waveY','playX','ticks','showOverview','showFrame','vignette','tilt','title','artist','textPos','textSize','fps','quality','useRange','sync'];
const S = {theme:'light', pal:'refpink'};
const val = e => e.type === 'checkbox' ? e.checked : (e.type === 'number' || e.type === 'range') ? +e.value : e.value;
const setField = (f, v) => { const e = $(f); if (!e) return; if (e.type === 'checkbox') e.checked = !!v; else e.value = v; if (e.type === 'range' && typeof paintRange === 'function') paintRange(e); };
function readAll(){ for (const f of FIELDS) S[f] = val($(f)); }
function save(){ try { localStorage.setItem('wf7', JSON.stringify({...S, title: undefined, artist: undefined, bpm: undefined, custom})); } catch(e){} }
function restore(){
  try {
    const d = JSON.parse(localStorage.getItem('wf7') || 'null'); if (!d) return false;
    for (const f of FIELDS) if (d[f] !== undefined) setField(f, d[f]);
    if (d.theme){ S.theme = d.theme; if (THEMES[d.theme]) Object.assign(S, THEMES[d.theme].x); } if (d.pal) S.pal = d.pal; if (Array.isArray(d.custom)) custom = d.custom;
    return true;
  } catch(e){ return false; }
}
