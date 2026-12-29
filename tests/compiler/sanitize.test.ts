// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { sanitize, MAX_SOURCE_BYTES } from '../../compiler/sanitize.mjs';

const ok = '#include <Arduino.h>\nvoid setup(){}\nvoid loop(){}\n';

describe('sanitize', () => {
  test('menerima sketch biasa', () => {
    expect(sanitize(ok, 'esp32')).toBeNull();
    expect(sanitize('#include <BluetoothSerial.h>\n#include <UniversalTelegramBot.h>\n' + ok, 'esp32')).toBeNull();
    expect(sanitize('#include <Servo.h>\n' + ok, 'uno')).toBeNull();
    expect(sanitize('#include <avr/io.h>\n#include <util/delay.h>\nint main(void){for(;;){}}\n', 'atmega328p')).toBeNull();
  });

  test.each([
    ['include dengan tanda kutip', '#include "rahasia.h"\n'],
    ['path absolut', '#include </etc/passwd>\n'],
    ['naik folder', '#include <../a.h>\n'],
    ['include terhitung (makro)', '#define F <Arduino.h>\n#include F\n'],
    ['digraph', '%:include <Arduino.h>\n'],
    ['penyambung baris', '#inc\\\nlude </etc/passwd>\n'],
    ['include_next', '#include_next <Arduino.h>\n'],
    ['asm', 'void f(){ asm("nop"); }\n'],
    ['__asm__', 'void f(){ __asm__("nop"); }\n'],
    ['.incbin', 'const char x[] = ".incbin";\n'],
    ['_Pragma', '_Pragma("GCC diagnostic ignored")\n'],
    ['#pragma', '#pragma GCC optimize("O0")\n'],
    ['#line', '#line 1 "x"\n'],
    ['#embed', '#embed "/etc/passwd"\n'],
  ])('menolak %s', (_name, src) => {
    expect(sanitize(src + ok, 'esp32')).toMatch(/tidak diizinkan|tidak didukung/);
  });

  test('menolak library di luar daftar dukungan dan menyebut daftarnya', () => {
    const msg = sanitize('#include <HTTPClient.h>\n' + ok, 'esp32');
    expect(msg).toMatch(/HTTPClient\.h/);
    expect(msg).toMatch(/BluetoothSerial\.h/);
    expect(sanitize('#include <BluetoothSerial.h>\n' + ok, 'uno')).toMatch(/tidak didukung/);
  });

  test('menolak sumber lebih dari 64 KiB', () => {
    expect(sanitize(ok + '//' + 'x'.repeat(MAX_SOURCE_BYTES), 'esp32')).toMatch(/64 KiB/);
  });

  test('menolak board tak dikenal', () => {
    expect(sanitize(ok, 'stm32')).toMatch(/board/i);
  });
});
