// Bundles the game with esbuild and produces a single self-contained game.html
// at the project root (all JS, CSS, JSON and PNG textures inlined).
// Entry point:  main.js
// HTML shell:   index.html  (contains <!--CSS--> and <!--JS--> markers)
// Output:       game.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const r = await build({
  entryPoints: ['main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  outdir: 'build-out',
  write: false,
  loader: { '.png': 'dataurl', '.json': 'json' },
  logLevel: 'info',
});
const js  = r.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = r.outputFiles.find((f) => f.path.endsWith('.css'))?.text || '';
let html = readFileSync('index.html', 'utf8');
html = html
  .replace('<!--CSS-->', `<style>${css}</style>`)
  .replace('<!--JS-->', () => `<script>${js.replace(/<\/script/g, '<\\/script')}</script>`);
writeFileSync('game.html', html);
console.log('game.html', (html.length / 1024).toFixed(0) + ' KB');
