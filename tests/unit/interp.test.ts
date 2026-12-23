// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkSource, createInterpreter, runFor } from '../../src/sim/interp';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { SimBus } from '../../src/sim/bus';
import type { CompileBoard } from '../../src/sim/boards';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit, PinRef, PlacedPart } from '../../src/circuit/types';
import rk012 from '../../src/content/projects/rk-012/circuit.json';
import { withUsb } from './power';

const r = (part: string, pin: string): PinRef => ({ part, pin });
const w = (a: PinRef, b: PinRef) => ({ from: a, to: b, color: 'red' as const });
const P = (id: string, type: PlacedPart['type']): PlacedPart => ({ id, type, x: 0, y: 0 });

const ESP: Circuit = { parts: [P('esp', 'esp32-devkit-v1')], wires: [] };
const UNO: Circuit = { parts: [P('uno', 'arduino-uno-r3')], wires: [] };
const DEFAULT: Record<CompileBoard, [Circuit, string]> = { esp32: [ESP, 'esp'], uno: [UNO, 'uno'], atmega328p: [{ parts: [P('mcu', 'atmega328p-dip28')], wires: [] }, 'mcu'] };

function boot(board: CompileBoard, source: string, circuit?: Circuit, boardId?: string) {
  const [c, id] = circuit ? [circuit, boardId!] : DEFAULT[board];
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(withUsb(c), id);
  const events: SimEvent[] = [];
  const engine = createInterpreter(source, board, { clock, inputs, bus, emit: (e) => events.push(e) });
  const run = (ms: number) => runFor(engine, ms, clock);
  return { engine, clock, inputs, bus, events, run };
}

const serialText = (events: SimEvent[]) => events.flatMap((e) => (e.t === 'serial' ? [e.text] : [])).join('');

/** Jalankan setup() dan ambil keluaran Serial. */
function output(board: CompileBoard, source: string, ms = 10): string {
  const s = boot(board, source);
  s.run(ms);
  return serialText(s.events);
}

const sketch = (body: string, extra = '') => `${extra}\nvoid setup(){ Serial.begin(9600);\n${body}\n}\nvoid loop(){ delay(100); }\n`;

describe('interpreter: bahasa', () => {
  test('int 16 bit di Uno meluap seperti aslinya, int 32 bit di ESP32 tidak', () => {
    const src = sketch('int x = 30000; x = x + 10000; Serial.println(x);');
    expect(output('uno', src)).toBe('-25536\r\n');
    expect(output('esp32', src)).toBe('40000\r\n');
  });

  test('pembagian bilangan bulat dan cetak float', () => {
    expect(output('uno', sketch('int a = 7 / 2; float b = 7 / 2.0; Serial.println(a); Serial.println(b); Serial.println(b, 3);'))).toBe('3\r\n3.50\r\n3.500\r\n');
  });

  test('String: gabung, +=, length, substring, indexOf', () => {
    const src = sketch('String s = "Jarak " + String(12) + " cm"; s += \'!\'; Serial.println(s); Serial.println(s.length()); Serial.println(s.substring(0, 5)); Serial.println(s.indexOf("cm"));');
    expect(output('esp32', src)).toBe('Jarak 12 cm!\r\n12\r\nJarak\r\n9\r\n');
  });

  test('char dicetak sebagai huruf, char + 1 sebagai angka', () => {
    expect(output('uno', sketch("char c = 'A'; Serial.print(c); Serial.print(c + 1); Serial.print((char)(c + 1));"))).toBe('A66B');
  });

  test('for, while, do, switch, break, continue, array, rekursi', () => {
    const src = sketch(
      `long total = 0; for (int i = 0; i < 5; i++) { if (data[i] == 1) continue; total += data[i]; }
      Serial.println(total);
      int k = 0; while (true) { k++; if (k > 3) break; } Serial.println(k);
      int j = 10; do { j -= 3; } while (j > 0); Serial.println(j);
      for (int m = 0; m < 3; m++) { switch (m) { case 0: Serial.print("nol "); break; case 1: Serial.print("satu "); default: Serial.print("lagi "); } }
      Serial.println(fakt(5));`,
      'int fakt(int n) { return n <= 1 ? 1 : n * fakt(n - 1); }\nint data[5] = {3, 1, 4, 1, 5};',
    );
    expect(output('uno', src)).toBe('12\r\n4\r\n-2\r\nnol satu lagi lagi 120\r\n');
  });

  test('HEX, BIN, dan unsigned yang berputar', () => {
    expect(output('uno', sketch("Serial.print(255, HEX); Serial.print(' '); Serial.print(5, BIN); Serial.print(' '); unsigned int u = 0; u--; Serial.print(u);"))).toBe('FF 101 65535');
  });

  test('map, constrain, max', () => {
    expect(output('uno', sketch("Serial.print(map(512, 0, 1023, 0, 255)); Serial.print(' '); Serial.print(constrain(300, 0, 255)); Serial.print(' '); Serial.print(max(3, 9));"))).toBe('127 255 9');
  });

  test('variabel static di dalam fungsi tetap tersimpan', () => {
    expect(output('uno', sketch('hitung(); hitung(); Serial.print(hitung());', 'int hitung() { static int n = 0; n++; return n; }'))).toBe('3');
  });

  test('#define, enum, dan fungsi yang ditulis setelah dipakai', () => {
    const src = '#define JEDA 250\nenum Mode { MATI, NYALA = 5 };\nvoid setup(){ Serial.begin(9600); Serial.print(dua(JEDA)); Serial.print(NYALA); }\nvoid loop(){}\nint dua(int x) { return x * 2; }\n';
    expect(output('uno', src)).toBe('5005');
  });

  test('delay memajukan millis()', () => {
    const s = boot('uno', 'void setup(){ Serial.begin(9600); delay(250); Serial.print(millis()); }\nvoid loop(){ delay(1000); }\n');
    s.run(300);
    expect(serialText(s.events)).toBe('250');
  });
});

describe('interpreter: pesan kesalahan', () => {
  test('kurang titik koma: baris pernyataan itu', () => {
    const errs = checkSource('uno', 'void setup(){\n  int a = 5\n  a++;\n}\nvoid loop(){}\n');
    expect(errs[0].line).toBe(2);
    expect(errs[0].message).toMatch(/titik koma/);
  });

  test('nama tidak dikenal memberi saran ejaan', () => {
    const errs = checkSource('uno', 'void setup(){ pinMod(13, OUTPUT); }\nvoid loop(){}\n');
    expect(errs[0].line).toBe(1);
    expect(errs[0].message).toMatch(/pinMod/);
    expect(errs[0].hint).toMatch(/pinMode/);
  });

  test('class belum didukung', () => {
    const errs = checkSource('uno', 'class Lampu { };\nvoid setup(){}\nvoid loop(){}\n');
    expect(errs[0].line).toBe(1);
    expect(errs[0].message).toMatch(/class/);
  });

  test('library di luar daftar ditolak', () => {
    const errs = checkSource('uno', '#include <Wire.h>\nvoid setup(){}\nvoid loop(){}\n');
    expect(errs[0].line).toBe(1);
    expect(errs[0].message).toMatch(/Wire\.h/);
  });

  test('loop() wajib ada', () => {
    expect(checkSource('uno', 'void setup(){}\n')[0].message).toMatch(/loop/);
  });

  test('ATmega mandiri: digitalWrite diarahkan ke register', () => {
    const errs = checkSource('atmega328p', 'int main(void){ digitalWrite(13, 1); }\n');
    expect(errs[0].message).toMatch(/digitalWrite/);
    expect(`${errs[0].message} ${errs[0].hint}`).toMatch(/register|PORT/);
  });

  test('mengubah const ditolak', () => {
    expect(checkSource('uno', 'const int A = 1;\nvoid setup(){ A = 2; }\nvoid loop(){}\n')[0].message).toMatch(/const/);
  });

  test('pembagian dengan nol berhenti dengan nomor baris', () => {
    const s = boot('uno', 'int nol = 0;\nvoid setup(){\n  Serial.print(10 / nol);\n}\nvoid loop(){}\n');
    expect(() => s.run(10)).toThrow(/Baris 3.*nol/);
  });

  test('rekursi tanpa akhir berhenti dengan pesan jelas', () => {
    const s = boot('esp32', 'int f(int n) { return f(n + 1); }\nvoid setup(){ f(0); }\nvoid loop(){}\n');
    expect(() => s.run(10)).toThrow(/terlalu dalam/);
  });

  test('semua kode bawaan proyek lolos pemeriksaan', () => {
    const files: [CompileBoard, string][] = [
      ['uno', 'rk-010/blink.ino'],
      ['uno', 'rk-012/palang_pintu.ino'],
      ['uno', 'rk-013/dimmer.ino'],
      ['esp32', 'rk-030/tombol_led.ino'],
      ['esp32', 'rk-031/mobil_bluetooth.ino'],
      ['esp32', 'rk-034/alarm_telegram.ino'],
      ['atmega328p', 'rk-040/kedip_register.c'],
    ];
    for (const [board, f] of files) expect(checkSource(board, readFileSync(`src/content/projects/${f}`, 'utf8')), f).toEqual([]);
  });
});

describe('interpreter: perangkat keras', () => {
  test('ESP32: blink D2', () => {
    const s = boot('esp32', 'void setup(){ pinMode(2, OUTPUT); }\nvoid loop(){ digitalWrite(2, HIGH); delay(1000); digitalWrite(2, LOW); delay(1000); }\n');
    s.run(2500);
    expect(s.bus.levelAt('R-D2', 10_000)).toBe(1);
    expect(s.bus.levelAt('R-D2', 1_500_000)).toBe(0);
    expect(s.bus.levelAt('R-D2', 2_100_000)).toBe(1);
    expect(s.events.filter((e) => e.t === 'state').length).toBeGreaterThanOrEqual(2);
  });

  test('ESP32: Serial.print float dengan 3 desimal', () => {
    expect(output('esp32', 'void setup(){ Serial.begin(115200); Serial.println("Halo"); Serial.print(3.14159, 3); }\nvoid loop(){ delay(100); }\n')).toBe('Halo\r\n3.142');
  });

  test('ESP32: BluetoothSerial dari HP virtual', () => {
    const s = boot(
      'esp32',
      "#include <BluetoothSerial.h>\nBluetoothSerial bt;\nvoid setup(){ bt.begin(\"Mobil\"); pinMode(25, OUTPUT); pinMode(26, OUTPUT); }\nvoid loop(){ if (bt.available()) { char c = bt.read(); if (c == 'F') { digitalWrite(25, HIGH); digitalWrite(26, LOW); } bt.print(\"OK \"); bt.println(c); } delay(20); }\n",
    );
    s.run(50);
    expect(s.bus.level('L-D25')).toBe(0);
    s.inputs.push('bt', 'F');
    s.run(50);
    expect(s.bus.level('L-D25')).toBe(1);
    expect(s.events.some((e) => e.t === 'bt-begin')).toBe(true);
    expect(s.events.flatMap((e) => (e.t === 'bt' ? [e.text] : [])).join('')).toBe('OK F\r\n');
  });

  test('ESP32: WiFi + Telegram virtual', () => {
    const s = boot(
      'esp32',
      '#include <WiFi.h>\n#include <WiFiClientSecure.h>\n#include <UniversalTelegramBot.h>\nWiFiClientSecure c; UniversalTelegramBot bot("TOKEN", c);\nvoid setup(){ WiFi.begin("rumah", "rahasia"); while (WiFi.status() != WL_CONNECTED) delay(100); bot.sendMessage("123", "Siap"); }\nvoid loop(){ int n = bot.getUpdates(bot.last_message_received + 1); for (int i = 0; i < n; i++) bot.sendMessage(bot.messages[i].chat_id, "Balas: " + bot.messages[i].text); delay(200); }\n',
    );
    s.run(3000);
    s.inputs.pushTelegram({ text: '/status', chat: '123', from: 'Budi' });
    s.run(600);
    const tg = s.events.filter((e) => e.t === 'telegram') as { chat: string; text: string }[];
    expect(tg.map((m) => m.text)).toEqual(['Siap', 'Balas: /status']);
    expect(tg[0].chat).toBe('123');
  });

  test('ESP32: pinMode(34, OUTPUT) memberi peringatan input saja', () => {
    const s = boot('esp32', 'void setup(){ pinMode(34, OUTPUT); digitalWrite(34, HIGH); }\nvoid loop(){ delay(100); }\n');
    s.run(10);
    expect((s.events.find((e) => e.t === 'warn') as { message: string } | undefined)?.message).toMatch(/GPIO34.*input/i);
    expect(s.bus.level('L-D34')).not.toBe(1);
  });

  test('ESP32: INPUT_PULLUP dan tombol ke GND', () => {
    const c: Circuit = {
      parts: [P('esp', 'esp32-devkit-v1'), P('btn', 'button-6mm')],
      wires: [w(r('esp', 'R-D18'), r('btn', '1a')), w(r('btn', '2a'), r('esp', 'R-GND'))],
    };
    const s = boot('esp32', 'void setup(){ pinMode(18, INPUT_PULLUP); Serial.begin(9600); }\nvoid loop(){ Serial.print(digitalRead(18)); delay(100); }\n', c, 'esp');
    s.run(150);
    s.inputs.setPressed('btn', true);
    s.run(200);
    expect(serialText(s.events)).toBe('1100');
  });

  test('ESP32: pulseIn HC-SR04 10 cm ≈ 580 µs', () => {
    const c: Circuit = {
      parts: [P('esp', 'esp32-devkit-v1'), P('hc', 'hc-sr04')],
      wires: [w(r('esp', 'L-VIN'), r('hc', 'VCC')), w(r('esp', 'L-GND'), r('hc', 'GND')), w(r('esp', 'R-D5'), r('hc', 'TRIG')), w(r('esp', 'R-D18'), r('hc', 'ECHO'))],
    };
    const s = boot('esp32', 'void setup(){ pinMode(5, OUTPUT); pinMode(18, INPUT); Serial.begin(9600); }\nvoid loop(){ digitalWrite(5, LOW); delayMicroseconds(2); digitalWrite(5, HIGH); delayMicroseconds(10); digitalWrite(5, LOW); Serial.println(pulseIn(18, HIGH, 30000)); delay(100); }\n', c, 'esp');
    s.inputs.setValue('hc', 10);
    s.run(50);
    expect(Number(serialText(s.events).split('\r\n')[0])).toBeCloseTo(580, -1);
  });

  test('Uno: blink D13 dan Serial masukan', () => {
    const s = boot('uno', 'void setup(){ pinMode(13, OUTPUT); Serial.begin(9600); Serial.println("Halo"); }\nvoid loop(){ digitalWrite(13, HIGH); delay(100); digitalWrite(13, LOW); delay(100); if (Serial.available()) { char c = Serial.read(); Serial.print(c); Serial.print(c); } }\n');
    s.run(350);
    expect(s.bus.levelAt('D13', 50_000)).toBe(1);
    expect(s.bus.levelAt('D13', 150_000)).toBe(0);
    expect(s.bus.levelAt('D13', 250_000)).toBe(1);
    s.inputs.push('serial', 'k');
    s.run(300);
    expect(serialText(s.events)).toBe('Halo\r\nkk');
  });

  test('Uno: potensiometer 50% → analogWrite D9 duty ± 0.5', () => {
    const c: Circuit = {
      parts: [P('uno', 'arduino-uno-r3'), P('pot', 'potentiometer')],
      wires: [w(r('pot', '1'), r('uno', 'GND-1')), w(r('pot', '3'), r('uno', '5V')), w(r('pot', 'W'), r('uno', 'A0'))],
    };
    const s = boot('uno', 'void setup(){ pinMode(9, OUTPUT); }\nvoid loop(){ analogWrite(9, analogRead(A0) / 4); delay(10); }\n', c, 'uno');
    s.inputs.setValue('pot', 0.5);
    s.run(50);
    expect(s.bus.pins.get('D9')?.pwm?.duty).toBeCloseTo(0.5, 1);
    expect(s.bus.pins.get('D9')?.pwm?.freq).toBeCloseTo(490.2, 0);
  });

  test('RK-012: servo tertutup saat jauh, terbuka saat dekat', () => {
    const s = boot('uno', readFileSync('src/content/projects/rk-012/palang_pintu.ino', 'utf8'), rk012 as Circuit, 'uno');
    s.inputs.setValue('hc', 100);
    s.run(300);
    expect(s.bus.models.partStates(s.clock.nowUs()).servo.servoAngle).toBeCloseTo(0, -1);
    s.inputs.setValue('hc', 10);
    s.run(300);
    expect(s.bus.models.partStates(s.clock.nowUs()).servo.servoAngle).toBeCloseTo(90, -1);
  });

  test('ATmega328P: register PB5 berkedip 500 ms bila diberi catu', () => {
    const c: Circuit = {
      parts: [P('mcu', 'atmega328p-dip28'), P('psu', 'power-5v')],
      wires: [w(r('psu', '5V'), r('mcu', 'P7')), w(r('psu', 'GND'), r('mcu', 'P8'))],
    };
    const s = boot('atmega328p', '#include <avr/io.h>\n#include <util/delay.h>\nint main(void){ DDRB |= _BV(PB5); for(;;){ PORTB ^= _BV(PB5); _delay_ms(500);} }\n', c, 'mcu');
    s.run(1200);
    expect(s.bus.levelAt('P19', 100_000)).toBe(1);
    expect(s.bus.levelAt('P19', 700_000)).toBe(0);
    expect(s.bus.levelAt('P19', 1_100_000)).toBe(1);
  });

  test('ATmega328P: tombol di PIND2 dengan pull-up', () => {
    const c: Circuit = {
      parts: [P('mcu', 'atmega328p-dip28'), P('psu', 'power-5v'), P('btn', 'button-6mm')],
      wires: [w(r('psu', '5V'), r('mcu', 'P7')), w(r('psu', 'GND'), r('mcu', 'P8')), w(r('mcu', 'P4'), r('btn', '1a')), w(r('btn', '2a'), r('psu', 'GND'))],
    };
    const s = boot('atmega328p', '#include <avr/io.h>\nint main(void){ DDRB |= (1 << DDB5); PORTD |= (1 << PORTD2); while (1) { if (!(PIND & (1 << PIND2))) PORTB |= (1 << PORTB5); else PORTB &= ~(1 << PORTB5); } }\n', c, 'mcu');
    // main() tidak bisa dilanjutkan setelah berhenti, jadi tombol ditekan lewat jam virtual dalam satu kali jalan.
    const pressedAfter = (us: number) => {
      const base = s.inputs.pressed.bind(s.inputs);
      s.inputs.pressed = () => (s.clock.nowUs() >= us ? new Set(['btn']) : base());
    };
    pressedAfter(5_000);
    s.run(10);
    expect(s.bus.levelAt('P19', 4_000)).toBe(0);
    expect(s.bus.levelAt('P19', 9_000)).toBe(1);
  });

  test('ATmega328P tanpa catu daya tidak berjalan dan memberi tahu', () => {
    const s = boot('atmega328p', '#include <avr/io.h>\nint main(void){ DDRB |= _BV(PB5); PORTB |= _BV(PB5); for(;;){} }\n');
    s.run(50);
    expect(s.bus.levelAt('P19', 40_000)).toBeUndefined();
    expect(s.events.some((e) => e.t === 'error' && /catu daya/.test(e.message))).toBe(true);
  });
});
