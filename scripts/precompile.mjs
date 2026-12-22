// Mengompilasi kode bawaan setiap proyek ke public/compiled/, supaya simulator
// bisa langsung jalan tanpa menunggu server kompilasi.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { compile, sourceHash } from '../compiler/compile.mjs';

const PROJECTS = 'src/content/projects';
const OUT = 'public/compiled';
const BOARDS = { 'esp32-devkit-v1': 'esp32', 'arduino-uno-r3': 'uno', 'atmega328p-dip28': 'atmega328p' };

await mkdir(OUT, { recursive: true });
const manifest = {};
let failed = false;
for (const slug of (await readdir(PROJECTS)).sort()) {
  const meta = JSON.parse(await readFile(join(PROJECTS, slug, 'project.json'), 'utf8'));
  const board = BOARDS[meta.board];
  if (!board) continue;
  const source = await readFile(join(PROJECTS, slug, meta.sketchName), 'utf8');
  const result = await compile(board, source);
  if (!result.ok) {
    failed = true;
    console.error(`${slug}: gagal dikompilasi`, result.errors);
    continue;
  }
  await writeFile(join(OUT, `${slug}.${result.format}`), result.data);
  manifest[slug] = { hash: sourceHash(board, source), format: result.format, board };
  console.log(`${slug}: ${result.format}, ${result.data.length} byte`);
}
await writeFile(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
if (failed) process.exit(1);
