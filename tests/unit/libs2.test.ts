// @vitest-environment node
import { describe, expect, test } from 'vitest';
import type { Circuit } from '../../src/circuit/types';
import type { PartId } from '../../src/geometry/types';
import { withUsb } from './power';
import { bootEspSource, bootUnoSource, runPiSource, serialOf } from './simHarness';

type Link = [string, string, string, string];

/** Rangkaian satu board + modul. */
function circuit(board: 'uno' | 'esp' | 'pi', parts: [string, PartId][], links: Link[]): Circuit {
  const type: PartId = board === 'uno' ? 'arduino-uno-r3' : board === 'esp' ? 'esp32-devkit-v1' : 'rpi4-b';
  return withUsb({
    parts: [{ id: board, type, x: 0, y: 0 }, ...parts.map(([id, t]) => ({ id, type: t, x: 0, y: 0 }))],
    wires: links.map(([a, ap, b, bp]) => ({ from: { part: a, pin: ap }, to: { part: b, pin: bp }, color: 'red' as const })),
  });
}

const DS_SKETCH = `#include <OneWire.h>
#include <DallasTemperature.h>
OneWire oneWire(2);
DallasTemperature sensors(&oneWire);
void setup() {
  Serial.begin(9600);
  sensors.begin();
  Serial.print("n=");
  Serial.println(sensors.getDeviceCount());
}
void loop() {
  sensors.requestTemperatures();
  float c = sensors.getTempCByIndex(0);
  if (c == DEVICE_DISCONNECTED_C) Serial.println("putus");
  else { Serial.print("T="); Serial.println(c, 2); }
  delay(1000);
}`;

describe('DS18B20', () => {
  test('Uno: OneWire + DallasTemperature membaca suhu slider lewat protokol 1-Wire', async () => {
    const c = circuit('uno', [['t', 'ds18b20']], [['t', 'VCC', 'uno', '5V'], ['t', 'GND', 'uno', 'GND-1'], ['t', 'DAT', 'uno', 'D2']]);
    const s = await bootUnoSource(DS_SKETCH, c);
    s.inputs.setValue('t', 23.75);
    s.run(2500);
    const out = serialOf(s.events);
    expect(out).toContain('n=1');
    expect(out).toContain('T=23.75');
  }, 60_000);

  test('Uno: tanpa probe tercetak "putus"', async () => {
    const c = circuit('uno', [], []);
    const s = await bootUnoSource(DS_SKETCH, c);
    s.run(1500);
    expect(serialOf(s.events)).toContain('n=0');
    expect(serialOf(s.events)).toContain('putus');
  }, 60_000);
});

describe('DS18B20 di ESP32', () => {
  test('DallasTemperature membaca suhu slider di GPIO4', async () => {
    const c = circuit('esp', [['t', 'ds18b20']], [['t', 'VCC', 'esp', 'R-3V3'], ['t', 'GND', 'esp', 'R-GND'], ['t', 'DAT', 'esp', 'R-D4']]);
    const s = await bootEspSource(DS_SKETCH.replace('OneWire oneWire(2)', 'OneWire oneWire(4)').replace('Serial.begin(9600)', 'Serial.begin(115200)'), c);
    s.inputs.setValue('t', -3.5);
    s.run(2000);
    const out = serialOf(s.events);
    expect(out).toContain('n=1');
    expect(out).toContain('T=-3.50');
  }, 60_000);
});

describe('DS18B20 di Raspberry Pi', () => {
  test('w1thermsensor membaca probe di GPIO4 (pin 7)', async () => {
    const c = circuit('pi', [['t', 'ds18b20']], [['t', 'VCC', 'pi', 'P1'], ['t', 'GND', 'pi', 'P9'], ['t', 'DAT', 'pi', 'P7']]);
    const src = 'from w1thermsensor import W1ThermSensor\nimport time\ns = W1ThermSensor()\nprint("T=%.2f" % s.get_temperature())\n';
    const r = await runPiSource(src, c, 3000, (inputs) => inputs.setValue('t', 19.3));
    expect(r.errors).toEqual([]);
    expect(r.serial).toContain('T=19.31');
  }, 60_000);

  test('tanpa probe: NoSensorFoundError', async () => {
    const r = await runPiSource('from w1thermsensor import W1ThermSensor\nW1ThermSensor()\n', circuit('pi', [], []), 1000);
    expect(JSON.stringify(r.errors)).toContain('NoSensorFound');
  }, 60_000);
});

describe('TM1637 di Raspberry Pi', () => {
  test('tm1637.numbers() menampilkan 12:34', async () => {
    const c = circuit('pi', [['d', 'tm1637']], [['d', 'VCC', 'pi', 'P1'], ['d', 'GND', 'pi', 'P9'], ['d', 'CLK', 'pi', 'P11'], ['d', 'DIO', 'pi', 'P13']]);
    const src = 'import tm1637\ntm = tm1637.TM1637(clk=17, dio=27)\ntm.brightness(4)\ntm.numbers(12, 34)\n';
    const r = await runPiSource(src, c, 1000);
    expect(r.errors).toEqual([]);
    expect(r.bus.models.partStates(0).d).toMatchObject({ on: true, brightness: 4, digits: '06,db,4f,66' });
  }, 60_000);
});
