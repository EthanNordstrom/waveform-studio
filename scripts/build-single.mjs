// Builds dist/waveform-studio.html: the whole app in one file, with every
// stylesheet and script inlined. Handy for sharing or keeping one file offline.
// Usage: node scripts/build-single.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

let html = read('index.html');

// <link rel="stylesheet" href="css/x.css"> -> <style>…</style> (local files only)
html = html.replace(/<link rel="stylesheet" href="((?!https?:)[^"]+)">/g,
  (_, href) => `<style>\n${read(href)}</style>`);

// <script src="js/x.js"></script> -> <script>…</script> (local files only)
html = html.replace(/<script src="((?!https?:)[^"]+)"><\/script>/g,
  (_, src) => `<script>\n${read(src).replace(/<\/script/gi, '<\\/script')}</script>`);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'waveform-studio.html'), html);
console.log(`Wrote dist/waveform-studio.html (${(html.length / 1024).toFixed(0)} KB)`);
