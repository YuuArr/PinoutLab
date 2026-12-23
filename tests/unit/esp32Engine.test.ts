// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { compile } from '../../compiler/compile.mjs';
import { createEsp32, runFor } from '../../src/sim/esp32/runtime';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { SimBus } from '../../src/sim/bus';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit } from '../../src/circuit/types';
import { withUsb } from './power';

const ESP_ONLY: Circuit = { parts: [{ id: 'esp', type: 'esp32-devkit-v1', x: 0, y: 0 }], wires: [] };

async function boot(source: string, circuit: Circuit = ESP_ONLY) {
  const r = await compile('esp32', source);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(withUsb(circuit), 'esp');
  const events: SimEvent[] = [];
  const engine = await createEsp32(r.data, { clock, inputs, bus, emit: (e) => events.push(e) });
  return { engine, clock, inputs, bus, events };
}

describe('mesin ESP32 (wasm)', () => {
  test('blink D2: HIGH di awal, LOW setelah 1 detik', async () => {
    const s = await boot('void setup(){ pinMode(2, OUTPUT); }\nvoid loop(){ digitalWrite(2, HIGH); delay(1000); digitalWrite(2, LOW); delay(1000); }\n');
    runFor(s.engine, 2500, s.clock);
    expect(s.bus.levelAt('R-D2', 10_000)).toBe(1);
    expect(s.bus.levelAt('R-D2', 1_500_000)).toBe(0);
    expect(s.bus.levelAt('R-D2', 2_100_000)).toBe(1);
    const states = s.events.filter((e) => e.t === 'state');
    expect(states.length).toBeGreaterThanOrEqual(2);
  }, 120_000);

  test('Serial.println menghasilkan teks di Serial Monitor', async () => {
    const s = await boot('void setup(){ Serial.begin(115200); Serial.println("Halo"); Serial.print(3.14159, 3); }\nvoid loop(){ delay(100); }\n');
    runFor(s.engine, 50, s.clock);
    const text = s.events.filter((e) => e.t === 'serial').map((e) => (e as { text: string }).text).join('');
    expect(text).toBe('Halo\r\n3.142');
  }, 120_000);

  test('BluetoothSerial: huruf F dari HP virtual membuat IN1=1, IN2=0', async () => {
    const s = await boot(
      '#include <BluetoothSerial.h>\nBluetoothSerial bt;\nvoid setup(){ bt.begin("Mobil"); pinMode(25, OUTPUT); pinMode(26, OUTPUT); }\nvoid loop(){ if (bt.available()) { char c = bt.read(); if (c == \'F\') { digitalWrite(25, HIGH); digitalWrite(26, LOW); } } delay(20); }\n',
    );
    runFor(s.engine, 50, s.clock);
    expect(s.bus.level('L-D25')).toBe(0);
    s.inputs.push('bt', 'F');
    runFor(s.engine, 50, s.clock);
    expect(s.bus.level('L-D25')).toBe(1);
    expect(s.bus.level('L-D26')).toBe(0);
    expect(s.events.some((e) => e.t === 'bt-begin')).toBe(true);
  }, 120_000);

  test('Telegram: sendMessage dan getUpdates lewat Telegram virtual', async () => {
    const s = await boot(
      '#include <WiFi.h>\n#include <WiFiClientSecure.h>\n#include <UniversalTelegramBot.h>\nWiFiClientSecure c; UniversalTelegramBot bot("TOKEN", c);\nvoid setup(){ WiFi.begin("rumah", "rahasia"); while (WiFi.status() != WL_CONNECTED) delay(100); bot.sendMessage("123", "Siap"); }\nvoid loop(){ int n = bot.getUpdates(bot.last_message_received + 1); for (int i = 0; i < n; i++) bot.sendMessage(bot.messages[i].chat_id, "Balas: " + bot.messages[i].text); delay(200); }\n',
    );
    runFor(s.engine, 3000, s.clock);
    s.inputs.pushTelegram({ text: '/status', chat: '123', from: 'Budi' });
    runFor(s.engine, 600, s.clock);
    const tg = s.events.filter((e) => e.t === 'telegram') as { chat: string; text: string }[];
    expect(tg.map((m) => m.text)).toEqual(['Siap', 'Balas: /status']);
    expect(tg[0].chat).toBe('123');
    expect(s.events.some((e) => e.t === 'wifi')).toBe(true);
  }, 120_000);

  test('loop ketat tanpa delay: status dikirim terbatas (< 10 kali per 100 ms)', async () => {
    const s = await boot('void setup(){ pinMode(2, OUTPUT); }\nvoid loop(){ digitalWrite(2, !digitalRead(2)); }\n');
    runFor(s.engine, 100, s.clock);
    expect(s.events.filter((e) => e.t === 'state').length).toBeLessThan(10);
  }, 120_000);

  test('pinMode(34, OUTPUT) memberi peringatan input saja', async () => {
    const s = await boot('void setup(){ pinMode(34, OUTPUT); digitalWrite(34, HIGH); }\nvoid loop(){ delay(100); }\n');
    runFor(s.engine, 10, s.clock);
    const warn = s.events.find((e) => e.t === 'warn') as { message: string } | undefined;
    expect(warn?.message).toMatch(/GPIO34.*input/i);
    expect(s.bus.level('L-D34')).not.toBe(1);
  }, 120_000);

  test('INPUT_PULLUP: tombol ke GND terbaca LOW saat ditekan', async () => {
    const c: Circuit = {
      parts: [{ id: 'esp', type: 'esp32-devkit-v1', x: 0, y: 0 }, { id: 'btn', type: 'button-6mm', x: 0, y: 0 }],
      wires: [{ from: { part: 'esp', pin: 'R-D18' }, to: { part: 'btn', pin: '1a' }, color: 'yellow' }, { from: { part: 'btn', pin: '2a' }, to: { part: 'esp', pin: 'R-GND' }, color: 'black' }],
    };
    const s = await boot('void setup(){ pinMode(18, INPUT_PULLUP); Serial.begin(9600); }\nvoid loop(){ Serial.print(digitalRead(18)); delay(100); }\n', c);
    runFor(s.engine, 150, s.clock);
    s.inputs.setPressed('btn', true);
    runFor(s.engine, 200, s.clock);
    const text = s.events.filter((e) => e.t === 'serial').map((e) => (e as { text: string }).text).join('');
    expect(text).toBe('1100');
  }, 120_000);

  test('pulseIn dari HC-SR04 pada jarak 10 cm ≈ 580 µs', async () => {
    const c: Circuit = {
      parts: [{ id: 'esp', type: 'esp32-devkit-v1', x: 0, y: 0 }, { id: 'hc', type: 'hc-sr04', x: 0, y: 0 }],
      wires: [
        { from: { part: 'esp', pin: 'L-VIN' }, to: { part: 'hc', pin: 'VCC' }, color: 'red' },
        { from: { part: 'esp', pin: 'L-GND' }, to: { part: 'hc', pin: 'GND' }, color: 'black' },
        { from: { part: 'esp', pin: 'R-D5' }, to: { part: 'hc', pin: 'TRIG' }, color: 'yellow' },
        { from: { part: 'esp', pin: 'R-D18' }, to: { part: 'hc', pin: 'ECHO' }, color: 'green' },
      ],
    };
    const s = await boot(
      'void setup(){ pinMode(5, OUTPUT); pinMode(18, INPUT); Serial.begin(9600); }\nvoid loop(){ digitalWrite(5, LOW); delayMicroseconds(2); digitalWrite(5, HIGH); delayMicroseconds(10); digitalWrite(5, LOW); Serial.println(pulseIn(18, HIGH, 30000)); delay(100); }\n',
      c,
    );
    s.inputs.setValue('hc', 10);
    runFor(s.engine, 50, s.clock);
    const text = s.events.filter((e) => e.t === 'serial').map((e) => (e as { text: string }).text).join('');
    expect(Number(text.split('\r\n')[0])).toBeCloseTo(580, -1);
  }, 120_000);
});
