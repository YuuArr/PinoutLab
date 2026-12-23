// @vitest-environment node
import { beforeEach, describe, expect, test } from 'vitest';
import { compile } from '../../compiler/compile.mjs';
import type { Circuit, PlacedPart, Wire } from '../../src/circuit/types';
import type { PartId } from '../../src/geometry/types';
import { createAvr } from '../../src/sim/avr/runtime';
import { SimBus } from '../../src/sim/bus';
import { VirtualClock } from '../../src/sim/clock';
import { createEsp32, runFor } from '../../src/sim/esp32/runtime';
import { MemoryInputs } from '../../src/sim/inputs';
import type { SimEvent } from '../../src/sim/protocol';
import { createInterpreter, runFor as runInterp } from '../../src/sim/interp';
import { serialOf } from './simHarness';
import { withUsb } from './power';

type Link = [string, string, string, string];

function circuit(board: [string, PartId], parts: [string, PartId][], links: Link[]): Circuit {
  const placed: PlacedPart[] = [board, ...parts].map(([id, type]) => ({ id, type, x: 0, y: 0 }));
  const wires: Wire[] = links.map(([a, ap, b, bp]) => ({ from: { part: a, pin: ap }, to: { part: b, pin: bp }, color: 'red' }));
  return withUsb({ parts: placed, wires });
}

type Mode = 'kompilasi' | 'penerjemah';
let mode: Mode = 'kompilasi';

function interp(c: Circuit, source: string, board: 'uno' | 'esp32') {
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(c, board === 'uno' ? 'uno' : 'esp');
  const events: SimEvent[] = [];
  const engine = createInterpreter(source, board, { clock, inputs, bus, emit: (e) => events.push(e) });
  return { inputs, bus, events, clock, run: (ms: number) => runInterp(engine, ms, clock) };
}

async function uno(c: Circuit, source: string) {
  if (mode === 'penerjemah') return interp(c, source, 'uno');
  const r = await compile('uno', source);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const inputs = new MemoryInputs();
  const bus = new SimBus(c, 'uno');
  const events: SimEvent[] = [];
  const engine = createAvr(new TextDecoder().decode(r.data), { inputs, bus, emit: (e) => events.push(e) }, 'uno');
  return { inputs, bus, events, run: (ms: number) => engine.run(ms) };
}

async function esp(c: Circuit, source: string) {
  if (mode === 'penerjemah') return interp(c, source, 'esp32');
  const r = await compile('esp32', source);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(c, 'esp');
  const events: SimEvent[] = [];
  const engine = await createEsp32(r.data, { clock, inputs, bus, emit: (e) => events.push(e) });
  return { inputs, bus, events, clock, run: (ms: number) => runFor(engine, ms, clock) };
}

const LCD_UNO: Link[] = [
  ['lcd', 'VCC', 'uno', '5V'],
  ['lcd', 'GND', 'uno', 'GND-1'],
  ['lcd', 'SDA', 'uno', 'A4'],
  ['lcd', 'SCL', 'uno', 'A5'],
];

describe.each<Mode>(['kompilasi', 'penerjemah'])('pustaka Uno (%s)', (m) => {
  beforeEach(() => {
    mode = m;
  });

  test('LiquidCrystal_I2C menulis ke LCD lewat TWI', async () => {
    const c = circuit(['uno', 'arduino-uno-r3'], [['lcd', 'lcd-i2c']], LCD_UNO);
    const src = `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
byte hati[8] = {0, 10, 31, 31, 14, 4, 0, 0};
void setup() {
  lcd.init();
  lcd.backlight();
  lcd.createChar(0, hati);
  lcd.setCursor(0, 0);
  lcd.print("Halo Rangkai");
  lcd.setCursor(3, 1);
  lcd.print(27.5, 1);
  lcd.write(byte(0));
}
void loop() {}`;
    const sim = await uno(c, src);
    sim.run(1500);
    const st = sim.bus.models.partStates(1500 * 1000).lcd;
    expect(st.line0).toBe('Halo Rangkai    ');
    expect(st.line1).toBe('   27.5\u0000        ');
    expect(st.backlight).toBe(true);
    expect(String(st.cgram).slice(0, 16)).toBe('000a1f1f0e040000');
  });

  test('LCD tanpa catu: peringatan alamat tidak menjawab', async () => {
    const c = circuit(['uno', 'arduino-uno-r3'], [['lcd', 'lcd-i2c']], LCD_UNO.slice(2));
    const sim = await uno(c, '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() { lcd.init(); lcd.print("x"); }\nvoid loop() {}');
    sim.run(1500);
    expect(sim.events.some((e) => e.t === 'warn' && /0x27/.test(e.message))).toBe(true);
  });

  test('DHT membaca suhu dan kelembapan dari protokol satu kabel', async () => {
    const c = circuit(['uno', 'arduino-uno-r3'], [['dht', 'dht22']], [['dht', 'VCC', 'uno', '5V'], ['dht', 'GND', 'uno', 'GND-1'], ['dht', 'DATA', 'uno', 'D2']]);
    const src = `#include <DHT.h>
DHT dht(2, DHT22);
void setup() { Serial.begin(9600); dht.begin(); }
void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) Serial.println("gagal");
  else { Serial.print(t, 1); Serial.print(" "); Serial.println(h, 1); }
  delay(2000);
}`;
    const sim = await uno(c, src);
    sim.inputs.setValue('dht', 31.4);
    sim.inputs.setValue('dht.h', 55.5);
    sim.run(1000);
    sim.inputs.setValue('dht', -5.2);
    sim.run(2100);
    const out = serialOf(sim.events);
    expect(out).toMatch(/^31\.4 55\.5\r\n-5\.2 55\.5\r\n/);
  });

  test('DHT tanpa kabel DATA: NAN', async () => {
    const c = circuit(['uno', 'arduino-uno-r3'], [['dht', 'dht22']], [['dht', 'VCC', 'uno', '5V'], ['dht', 'GND', 'uno', 'GND-1']]);
    const sim = await uno(c, '#include <DHT.h>\nDHT dht(2, DHT22);\nvoid setup() { Serial.begin(9600); dht.begin(); Serial.println(isnan(dht.readTemperature()) ? "gagal" : "ok"); }\nvoid loop() {}');
    sim.run(100);
    expect(serialOf(sim.events)).toBe('gagal\r\n');
  });

  test('Keypad.getKey mengembalikan tombol sekali per tekanan', async () => {
    const rows = ['D9', 'D8', 'D7', 'D6'];
    const cols = ['D5', 'D4', 'D3', 'D2'];
    const c = circuit(
      ['uno', 'arduino-uno-r3'],
      [['kp', 'keypad-4x4']],
      [...rows.map((p, i): Link => ['kp', `R${i + 1}`, 'uno', p]), ...cols.map((p, i): Link => ['kp', `C${i + 1}`, 'uno', p])],
    );
    const src = `#include <Keypad.h>
const byte ROWS = 4, COLS = 4;
char keys[ROWS][COLS] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};
byte rowPins[ROWS] = {9, 8, 7, 6};
byte colPins[COLS] = {5, 4, 3, 2};
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);
void setup() { Serial.begin(9600); }
void loop() { char k = keypad.getKey(); if (k) Serial.print(k); }`;
    const sim = await uno(c, src);
    sim.run(50);
    for (const [i, key] of [[13, '0'], [7, 'B'], [14, '#']] as const) {
      sim.inputs.setValue('kp', i);
      sim.inputs.setPressed('kp', true);
      sim.run(100);
      sim.inputs.setPressed('kp', false);
      sim.run(50);
      expect(serialOf(sim.events).endsWith(key)).toBe(true);
    }
    expect(serialOf(sim.events)).toBe('0B#');
  });
});

describe.each<Mode>(['kompilasi', 'penerjemah'])('pustaka ESP32 (%s)', (m) => {
  beforeEach(() => {
    mode = m;
  });

  const LCD_ESP: Link[] = [
    ['lcd', 'VCC', 'esp', 'L-VIN'],
    ['lcd', 'GND', 'esp', 'L-GND'],
    ['lcd', 'SDA', 'esp', 'R-D21'],
    ['lcd', 'SCL', 'esp', 'R-D22'],
  ];

  test('LCD I2C, DHT, dan Serial2', async () => {
    const c = circuit(
      ['esp', 'esp32-devkit-v1'],
      [['lcd', 'lcd-i2c'], ['dht', 'dht22']],
      [...LCD_ESP, ['dht', 'VCC', 'esp', 'R-3V3'], ['dht', 'GND', 'esp', 'R-GND'], ['dht', 'DATA', 'esp', 'R-D4']],
    );
    const src = `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(4, DHT22);
void setup() {
  Serial2.begin(9600, SERIAL_8N1, 16, 17);
  lcd.init();
  lcd.backlight();
  dht.begin();
}
void loop() {
  float t = dht.readTemperature();
  lcd.setCursor(0, 0);
  lcd.print("Suhu ");
  lcd.print(t, 1);
  Serial2.println(t, 1);
  while (Serial2.available()) lcd.setCursor(0, 1), lcd.write(Serial2.read());
  delay(2000);
}`;
    const sim = await esp(c, src);
    sim.inputs.setValue('dht', 29.5);
    sim.inputs.push('serial2', 'X');
    sim.run(2500);
    const st = sim.bus.models.partStates(sim.clock.nowUs()).lcd;
    expect(st.line0).toBe('Suhu 29.5       ');
    expect(st.line1).toBe('X               ');
    expect(sim.events.filter((e) => e.t === 'uart2').map((e) => (e as { text: string }).text).join('')).toMatch(/^29\.50?\r\n/);
  });
});

describe('pustaka Raspberry Pi', () => {
  test('RPLCD, adafruit_dht, MotionSensor', async () => {
    const { createPi } = await import('../../src/sim/pi/runtime');
    const c = circuit(
      ['pi', 'rpi4-b'],
      [['lcd', 'lcd-i2c'], ['dht', 'dht22'], ['pir', 'pir']],
      [
        ['lcd', 'VCC', 'pi', 'P2'], ['lcd', 'GND', 'pi', 'P6'], ['lcd', 'SDA', 'pi', 'P3'], ['lcd', 'SCL', 'pi', 'P5'],
        ['dht', 'VCC', 'pi', 'P1'], ['dht', 'GND', 'pi', 'P9'], ['dht', 'DATA', 'pi', 'P7'],
        ['pir', 'VCC', 'pi', 'P4'], ['pir', 'GND', 'pi', 'P14'], ['pir', 'OUT', 'pi', 'P11'],
      ],
    );
    const clock = new VirtualClock();
    const inputs = new MemoryInputs();
    inputs.setValue('dht', 24.3);
    inputs.setPressed('pir', true);
    const bus = new SimBus(c, 'pi');
    const events: SimEvent[] = [];
    const pi = await createPi({ clock, inputs, bus, emit: (e) => events.push(e) });
    const src = `import adafruit_dht, board
from gpiozero import MotionSensor
from RPLCD.i2c import CharLCD
lcd = CharLCD('PCF8574', 0x27, cols=16, rows=2)
dht = adafruit_dht.DHT22(board.D4)
pir = MotionSensor(17)
lcd.write_string("T=%.1f\\u00b0C" % dht.temperature)
lcd.cursor_pos = (1, 0)
lcd.write_string("gerak" if pir.motion_detected else "diam")
print(dht.humidity)
`;
    await pi.run(src, { untilUs: 3_000_000 });
    const st = bus.models.partStates(clock.nowUs()).lcd;
    expect(events.filter((e) => e.t === 'error')).toEqual([]);
    expect(st.line0).toBe('T=24.3°C        ');
    expect(st.line1).toBe('gerak           ');
    expect(serialOf(events)).toBe('70.0\n');
  }, 60_000);
});
