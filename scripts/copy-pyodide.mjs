// Menyalin aset Pyodide ke public/pyodide/ supaya dilayani dari origin sendiri
// (wajib karena halaman memakai Cross-Origin-Embedder-Policy: require-corp).
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const FILES = ['pyodide.mjs', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const src = dirname(createRequire(import.meta.url).resolve('pyodide/package.json'));
const out = 'public/pyodide';
await mkdir(out, { recursive: true });
for (const f of FILES) await copyFile(join(src, f), join(out, f));
console.log(`Pyodide disalin ke ${out}/`);
