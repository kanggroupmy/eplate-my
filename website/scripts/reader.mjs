/* Puts the VOC (geran) reader's files in public/reader, so customers' browsers load them from eplate.my and from nobody else.
 * Runs by itself before `npm run dev` and `npm run build`. The copies are not kept in git. */
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { READER } from '../lib/voc.ts';

const from = (path) => fileURLToPath(new URL(`../node_modules/${path}`, import.meta.url));
const to = fileURLToPath(new URL(`../public${READER}`, import.meta.url));
rmSync(fileURLToPath(new URL('../public/reader', import.meta.url)), { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const [path, name] of [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  /* The browser takes the fastest of these three that it can run. */
  ...['', '-simd', '-relaxedsimd'].map((kind) => [`tesseract.js-core/tesseract-core${kind}-lstm.wasm.js`, `tesseract-core${kind}-lstm.wasm.js`]),
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
  ['pdfjs-dist/legacy/build/pdf.min.mjs', 'pdf.min.mjs'],
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf.worker.min.mjs'],
  ['pdfjs-dist/standard_fonts', 'fonts'],
  ['pdfjs-dist/wasm', 'wasm']
]) cpSync(from(path), `${to}/${name}`, { recursive: true });
