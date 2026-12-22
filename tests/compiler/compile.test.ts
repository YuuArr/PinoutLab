// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { compile } from '../../compiler/compile.mjs';

const BLINK_ESP32 = 'void setup(){ pinMode(2, OUTPUT); Serial.begin(115200); }\nvoid loop(){ digitalWrite(2, HIGH); delay(500); digitalWrite(2, LOW); delay(500); Serial.println(millis()); }\n';
const BLINK_UNO = '#include <Servo.h>\nServo s;\nvoid setup(){ pinMode(13, OUTPUT); s.attach(6); }\nvoid loop(){ digitalWrite(13, !digitalRead(13)); s.write(90); delay(500); }\n';
const AVR = '#include <avr/io.h>\n#include <util/delay.h>\nint main(void){ DDRB |= _BV(PB5); for(;;){ PORTB ^= _BV(PB5); _delay_ms(500);} }\n';

describe('compile (toolchain sungguhan)', () => {
  test('esp32 → WebAssembly yang mengekspor rk_setup/rk_loop', async () => {
    const r = await compile('esp32', BLINK_ESP32);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.format).toBe('wasm');
    expect(Array.from(r.data.subarray(0, 4))).toEqual([0, 0x61, 0x73, 0x6d]);
    const mod = new WebAssembly.Module(r.data);
    const names = WebAssembly.Module.exports(mod).map((e) => e.name);
    expect(names).toEqual(expect.arrayContaining(['rk_setup', 'rk_loop', 'memory']));
  }, 120_000);

  test('uno → Intel HEX, termasuk library Servo', async () => {
    const r = await compile('uno', BLINK_UNO);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.format).toBe('hex');
    expect(new TextDecoder().decode(r.data)).toMatch(/^:10000000/);
  }, 180_000);

  test('atmega328p → Intel HEX dari C murni', async () => {
    const r = await compile('atmega328p', AVR);
    expect(r.ok).toBe(true);
    if (r.ok) expect(new TextDecoder().decode(r.data)).toMatch(/^:/);
  }, 60_000);

  test('kode salah → error berbahasa Indonesia dengan nomor baris sketch', async () => {
    const r = await compile('esp32', 'void setup(){\n  pinMod(2, OUTPUT);\n}\nvoid loop(){}\n');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0].line).toBe(2);
    expect(r.errors[0].message).toMatch(/pinMod/);
  }, 120_000);

  test('sanitize dijalankan sebelum compiler', async () => {
    const r = await compile('esp32', '#include "/etc/passwd"\nvoid setup(){}\nvoid loop(){}\n');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0].message).toMatch(/tidak diizinkan/);
  });
});
