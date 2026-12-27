// Bundles the game with esbuild and produces a single self-contained game.html
// at the project root (all JS, CSS, JSON and PNG textures inlined).
// Entry point:  Nardy/main.js
// Team folders: each member's folder holds some of the modules. Imports such as
//               '../hud/hud.js' are looked up in every folder, in TEAM order.
// HTML shell:   index.html  (contains <!--CSS--> and <!--JS--> markers)
// Output:       game.html
import { build } from 'esbuild';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
process.chdir(ROOT);
// tutorial/ is in both Mariam and Rodina: the first folder in this list wins (Mariam's copy is used)
const TEAM = ['Nardy', 'Mariam', 'Tasneem', 'Rodina'];

const teamFolders = {
  name: 'team-folders',
  setup(b) {
    b.onResolve({ filter: /^\.\.?\// }, (args) => {
      const here = resolve(args.resolveDir, args.path);
      if (existsSync(here)) return { path: here };
      const inside = relative(ROOT, here).split(sep).slice(1).join(sep); // drop the member's name
      for (const who of TEAM) {
        const p = join(ROOT, who, inside);
        if (existsSync(p)) return { path: p };
      }
      return { errors: [{ text: `Cannot find ${args.path} in any team folder` }] };
    });
  },
};

const r = await build({
  entryPoints: ['Nardy/main.js'],
  plugins: [teamFolders],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  outdir: 'build-out',
  write: false,
  loader: { '.png': 'dataurl', '.woff2': 'dataurl', '.json': 'json' },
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
