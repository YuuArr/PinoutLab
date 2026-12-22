#!/usr/bin/env bash
# Bangun SDK ESP32 dan core Arduino sekali saat codespace dibuat, agar kompilasi pertama cepat.
set -euo pipefail
cd "$(dirname "$0")/../compiler"
node -e "
const m = await import('./compile.mjs');
for (const b of ['esp32', 'uno']) {
  const r = await m.compile(b, 'void setup(){}\nvoid loop(){}\n');
  if (!r.ok) { console.error(b, JSON.stringify(r.errors)); process.exit(1); }
}
console.log('Toolchain siap.');
" --input-type=module
