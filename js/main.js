// Start-up: restore settings, reset to defaults, start drawing
'use strict';

// ---------- boot ----------
const DEFAULTS = {}; for (const f of FIELDS){ const el = $(f); DEFAULTS[f] = el.type === 'checkbox' ? el.checked : el.value; }
function resetDefaults(){
  for (const f of FIELDS){ if (f === 'bpm' || f === 'title' || f === 'artist') continue; const el = $(f); if (el.type === 'checkbox') el.checked = DEFAULTS[f]; else el.value = DEFAULTS[f]; }
  readAll(); applyTheme('light'); applyPal('refpink'); readAll(); P = palette(); tiles.clear(); tileKey = ''; applySize(); paintRanges(); save();
  const b = $('reset'); b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin');
  status('Back to the default look'); setTimeout(() => status(''), 1400);
}
$('reset').addEventListener('click', resetDefaults);
if (!restore()){ readAll(); applyTheme('light'); applyPal('refpink'); }
readAll(); P = palette(); markTheme(); applySize(); buildPals(); paintRanges();
requestAnimationFrame(frame);
status('Building demo loop…');
demo().catch(() => status(''));
