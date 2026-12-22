// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { compile } from '../../compiler/compile.mjs';
import { sanitize } from '../../compiler/sanitize.mjs';

// Kata asm dan direktif .incbin dirakit ulang sesudah pemeriksaan teks: token paste dan
// penggabungan string. Pemeriksaan teks meloloskannya, jadi hasil kompilasi antara harus diperiksa.
const PASTE = '#define CAT(a, b) a##b\n#define ASM CAT(as, m)\n';
const INCBIN = 'ASM volatile(".inc" "bin \\"/etc/hostname\\"");';

const PAYLOADS = {
  atmega328p: `#include <avr/io.h>\n${PASTE}int main(void){ ${INCBIN} for(;;){} }\n`,
  uno: `${PASTE}void setup(){ ${INCBIN} }\nvoid loop(){}\n`,
  esp32: `${PASTE}void setup(){ ${INCBIN} }\nvoid loop(){}\n`,
} as const;

describe('kode yang lolos pemeriksaan teks tetap tidak bisa membaca berkas server', () => {
  test('payload memang lolos sanitize (pemeriksaan teks saja tidak cukup)', () => {
    for (const [board, src] of Object.entries(PAYLOADS)) expect(sanitize(src, board)).toBeNull();
  });

  for (const [board, src] of Object.entries(PAYLOADS)) {
    test(`${board}: asm yang dirakit ulang ditolak sebelum dirakit`, async () => {
      const r = await compile(board, src);
      expect(r.ok).toBe(false);
      if (r.ok) return;
      expect(r.errors[0].message).toMatch(/[Aa]ssembly|\.incbin/);
    }, 180_000);
  }

  test('pesan error tidak membocorkan path absolut server', async () => {
    // Flash penuh: error linker yang tidak dikenali errors.mjs, hint berasal dari stderr mentah.
    const big = '#include <avr/io.h>\nconst char a[30000] = {1};\nconst char b[30000] = {2};\nint main(void){ return a[PINB] + b[PINC]; }\n';
    const r = await compile('atmega328p', big);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const text = r.errors.map((e) => `${e.message} ${e.hint}`).join('\n');
    expect(text).not.toMatch(/\/(tmp|usr|home)\//);
  }, 60_000);
});
