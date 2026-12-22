// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { translateErrors } from '../../compiler/errors.mjs';

describe('translateErrors', () => {
  test('menerjemahkan error gcc yang umum ke bahasa Indonesia dengan nomor baris', () => {
    const stderr = [
      "sketch.ino:7:3: error: 'pinMod' was not declared in this scope; did you mean 'pinMode'?",
      "sketch.ino:9:15: error: expected ';' before '}' token",
      'sketch.ino:12:5: warning: unused variable',
    ].join('\n');
    const errs = translateErrors(stderr);
    expect(errs).toHaveLength(2);
    expect(errs[0]).toMatchObject({ line: 7 });
    expect(errs[0].message).toMatch(/pinMod.*belum dikenal/);
    expect(errs[0].hint).toMatch(/pinMode/);
    expect(errs[1]).toMatchObject({ line: 9 });
    expect(errs[1].message).toMatch(/titik koma/);
  });

  test('error tanpa pola tetap ditampilkan apa adanya', () => {
    const errs = translateErrors("sketch.ino:3:1: error: something odd happened");
    expect(errs[0]).toMatchObject({ line: 3, message: 'something odd happened' });
  });

  test('error linker undefined reference', () => {
    const errs = translateErrors("/tmp/x.o: undefined reference to `bacaJarak()'");
    expect(errs[0].message).toMatch(/bacaJarak/);
    expect(errs[0].line).toBe(0);
  });
});
