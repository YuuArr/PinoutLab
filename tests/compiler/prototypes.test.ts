// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { addPrototypes } from '../../compiler/prototypes.mjs';

describe('addPrototypes', () => {
  test('sketch RK-012: deklarasi bacaJarak disisipkan sebelum fungsi pertama, nomor baris tetap', () => {
    const src = readFileSync('src/content/projects/rk-012/palang_pintu.ino', 'utf8');
    const out = addPrototypes(src);
    expect(out).toContain('long bacaJarak();');
    expect(out.indexOf('long bacaJarak();')).toBeLessThan(out.indexOf('void setup() {'));
    expect(out).toMatch(/#line 5 "sketch.ino"\nvoid setup\(\) \{/);
    expect(out.startsWith('#include <Arduino.h>\n#line 1 "sketch.ino"\n')).toBe(true);
  });

  test('fungsi dengan parameter dan tipe pointer, tanpa menyentuh isi fungsi', () => {
    const out = addPrototypes('int tambah(int a, int b) {\n  return a + b;\n}\nconst char* nama()\n{\n  if (1) { return "x"; }\n}\n');
    expect(out).toContain('int tambah(int a, int b);');
    expect(out).toContain('const char* nama();');
    expect(out).not.toContain('if (1);');
  });

  test('komentar dan string tidak dianggap fungsi', () => {
    const out = addPrototypes('// void palsu() {\n/* int juga() { */\nvoid asli() {}\n');
    expect(out).not.toContain('palsu();');
    expect(out).not.toContain('juga();');
    expect(out).toContain('void asli();');
  });
});
