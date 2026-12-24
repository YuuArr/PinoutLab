// @vitest-environment node
import { describe, expect, test } from 'vitest';
import type { Circuit, PlacedPart } from '../../src/circuit/types';
import type { PartId } from '../../src/geometry/types';
import { OLED_W } from '../../src/sim/ssd1306';
import { SimBus } from '../../src/sim/bus';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { createInterpreter, runFor as runInterp } from '../../src/sim/interp';
import type { SimEvent } from '../../src/sim/protocol';
import { withUsb } from './power';
import { bootEspSource, bootUnoSource, serialOf } from './simHarness';

type Board = 'uno' | 'esp';
const BOARD: Record<Board, { type: PartId; v: string; gnd: string; sda: string; scl: string; d: (n: number) => string }> = {
  uno: { type: 'arduino-uno-r3', v: '5V', gnd: 'GND-1', sda: 'A4', scl: 'A5', d: (n) => `D${n}` },
  esp: { type: 'esp32-devkit-v1', v: 'R-3V3', gnd: 'R-GND', sda: 'R-D21', scl: 'R-D22', d: (n) => `R-D${n}` },
};

function circuit(board: Board, part: PartId, pins: [string, string][]): Circuit {
  const b = BOARD[board];
  const parts: PlacedPart[] = [{ id: board, type: b.type, x: 0, y: 0 }, { id: 'm', type: part, x: 0, y: 0 }];
  const map = (p: string) => (p === 'V' ? b.v : p === 'G' ? b.gnd : p === 'SDA' ? b.sda : p === 'SCL' ? b.scl : b.d(Number(p)));
  return withUsb({ parts, wires: pins.map(([mp, bp]) => ({ from: { part: 'm', pin: mp }, to: { part: board, pin: map(bp) }, color: 'red' as const })) });
}
const boot = (board: Board, src: string, c: Circuit) => (board === 'uno' ? bootUnoSource(src, c) : bootEspSource(src, c));

const OLED_SKETCH = `#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 64, &Wire, -1);
void setup() {
  Serial.begin(115200);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) { Serial.println("OLED gagal"); return; }
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println(F("Halo"));
  display.drawRect(100, 40, 20, 10, SSD1306_WHITE);
  display.display();
  Serial.println("ok");
}
void loop() {}`;

const RTC_SKETCH = `#include <RTClib.h>
RTC_DS3231 rtc;
void setup() {
  Serial.begin(115200);
  if (!rtc.begin()) { Serial.println("RTC gagal"); return; }
  rtc.adjust(DateTime(2026, 12, 24, 23, 59, 58));
  delay(3000);
  DateTime n = rtc.now();
  char buf[] = "DD/MM/YYYY hh:mm:ss";
  Serial.println(n.toString(buf));
  Serial.println(n.dayOfTheWeek());
  Serial.println(rtc.lostPower());
}
void loop() {}`;

const TM_SKETCH = `#include <TM1637Display.h>
TM1637Display tm(2, 3);
void setup() {
  tm.setBrightness(5);
  tm.showNumberDecEx(1234, 0b01000000, true);
}
void loop() {}`;

for (const board of ['uno', 'esp'] as Board[]) {
  describe(`modul tampilan di ${board}`, () => {
    test('Adafruit_SSD1306 menggambar teks dan kotak ke OLED', async () => {
      const s = await boot(board, OLED_SKETCH, circuit(board, 'oled', [['VCC', 'V'], ['GND', 'G'], ['SDA', 'SDA'], ['SCL', 'SCL']]));
      s.run(1500);
      expect(serialOf(s.events)).toContain('ok');
      const st = s.bus.models.partStates(0).m as { on: boolean; fb: string };
      expect(st.on).toBe(true);
      const ram = Uint8Array.from({ length: st.fb.length / 2 }, (_, i) => parseInt(st.fb.slice(i * 2, i * 2 + 2), 16));
      const px = (x: number, y: number) => (ram[(y >> 3) * OLED_W + x] >> (y & 7)) & 1;
      // 'H' kolom pertama penuh 7 baris; sudut kotak (100,40) dan (119,49).
      expect([0, 1, 2, 3, 4, 5, 6].map((y) => px(0, y))).toEqual([1, 1, 1, 1, 1, 1, 1]);
      expect([px(100, 40), px(119, 49), px(110, 45)]).toEqual([1, 1, 0]);
    }, 60_000);

    test('OLED tanpa catu: begin() gagal', async () => {
      const s = await boot(board, OLED_SKETCH, circuit(board, 'oled', [['SDA', 'SDA'], ['SCL', 'SCL']]));
      s.run(500);
      expect(serialOf(s.events)).toContain('OLED gagal');
    }, 60_000);

    test('RTClib: adjust lalu now() berjalan 3 detik melewati tengah malam', async () => {
      const s = await boot(board, RTC_SKETCH, circuit(board, 'rtc', [['VCC', 'V'], ['GND', 'G'], ['SDA', 'SDA'], ['SCL', 'SCL']]));
      s.run(3500);
      const out = serialOf(s.events);
      expect(out).toContain('25/12/2026 00:00:01');
      expect(out).toMatch(/00:00:01\r\n5\r\n0/);
    }, 60_000);

    test('TM1637Display: 12:34 dengan titik dua', async () => {
      const [clk, dio] = board === 'uno' ? ['2', '3'] : ['18', '19'];
      const s = await boot(board, TM_SKETCH.replace('tm(2, 3)', `tm(${clk}, ${dio})`), circuit(board, 'tm1637', [['VCC', 'V'], ['GND', 'G'], ['CLK', clk], ['DIO', dio]]));
      s.run(500);
      expect(s.bus.models.partStates(0).m).toMatchObject({ on: true, brightness: 5, digits: '06,db,4f,66' });
    }, 60_000);
  });
}

/** Penerjemah browser (dipakai saat kode diubah tanpa server kompilasi). */
function interp(board: Board, src: string, c: Circuit) {
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(c, board);
  const events: SimEvent[] = [];
  const engine = createInterpreter(src, board === 'uno' ? 'uno' : 'esp32', { clock, inputs, bus, emit: (e) => events.push(e) });
  return { inputs, bus, events, run: (ms: number) => runInterp(engine, ms, clock) };
}

const fbPixel = (fb: string) => {
  const ram = Uint8Array.from({ length: fb.length / 2 }, (_, i) => parseInt(fb.slice(i * 2, i * 2 + 2), 16));
  return (x: number, y: number) => (ram[(y >> 3) * OLED_W + x] >> (y & 7)) & 1;
};

for (const board of ['uno', 'esp'] as Board[]) {
  describe(`penerjemah ${board}`, () => {
    test('OLED: teks dan kotak sama dengan hasil kompilasi', () => {
      const s = interp(board, OLED_SKETCH, circuit(board, 'oled', [['VCC', 'V'], ['GND', 'G'], ['SDA', 'SDA'], ['SCL', 'SCL']]));
      s.run(1500);
      expect(serialOf(s.events)).toContain('ok');
      const st = s.bus.models.partStates(0).m as { on: boolean; fb: string };
      expect(st.on).toBe(true);
      const px = fbPixel(st.fb);
      expect([0, 1, 2, 3, 4, 5, 6].map((y) => px(0, y))).toEqual([1, 1, 1, 1, 1, 1, 1]);
      expect([px(100, 40), px(119, 49), px(110, 45)]).toEqual([1, 1, 0]);
    });

    test('RTClib: adjust, now(), toString()', () => {
      const s = interp(board, RTC_SKETCH, circuit(board, 'rtc', [['VCC', 'V'], ['GND', 'G'], ['SDA', 'SDA'], ['SCL', 'SCL']]));
      s.run(3500);
      expect(serialOf(s.events)).toMatch(/25\/12\/2026 00:00:01\r\n5\r\n0/);
    });

    test('TM1637Display: 12:34', () => {
      const [clk, dio] = board === 'uno' ? ['2', '3'] : ['18', '19'];
      const s = interp(board, TM_SKETCH.replace('tm(2, 3)', `tm(${clk}, ${dio})`), circuit(board, 'tm1637', [['VCC', 'V'], ['GND', 'G'], ['CLK', clk], ['DIO', dio]]));
      s.run(500);
      expect(s.bus.models.partStates(0).m).toMatchObject({ on: true, brightness: 5, digits: '06,db,4f,66' });
    });

    test('DallasTemperature membaca suhu slider', () => {
      const pin = board === 'uno' ? '2' : '4';
      const src = `#include <OneWire.h>
#include <DallasTemperature.h>
OneWire oneWire(${pin});
DallasTemperature sensors(&oneWire);
void setup() { Serial.begin(9600); sensors.begin(); Serial.print("n="); Serial.println(sensors.getDeviceCount()); }
void loop() { sensors.requestTemperatures(); Serial.println(sensors.getTempCByIndex(0), 2); delay(1000); }`;
      const s = interp(board, src, circuit(board, 'ds18b20', [['VCC', 'V'], ['GND', 'G'], ['DAT', pin]]));
      s.inputs.setValue('m', 31.3);
      s.run(1500);
      const out = serialOf(s.events);
      expect(out).toContain('n=1');
      expect(out).toContain('31.31');
    });
  });
}
