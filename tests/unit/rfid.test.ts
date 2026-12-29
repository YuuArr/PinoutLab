// @vitest-environment node
import { describe, expect, test } from 'vitest';
import type { Circuit, PlacedPart } from '../../src/circuit/types';
import type { PartId } from '../../src/geometry/types';
import { SimBus } from '../../src/sim/bus';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { createInterpreter, runFor as runInterp } from '../../src/sim/interp';
import type { SimEvent } from '../../src/sim/protocol';
import { withUsb } from './power';
import { bootEspSource, bootUnoSource, runPiSource, serialOf } from './simHarness';

type Board = 'uno' | 'esp';
/** Pin SPI standar: SDA(SS), SCK, MOSI, MISO, RST. */
const PINS: Record<Board, { type: PartId; v: string; gnd: string; spi: Record<string, string> }> = {
  uno: { type: 'arduino-uno-r3', v: '3V3', gnd: 'GND-1', spi: { SDA: 'D10', SCK: 'D13', MOSI: 'D11', MISO: 'D12', RST: 'D9' } },
  esp: { type: 'esp32-devkit-v1', v: 'R-3V3', gnd: 'R-GND', spi: { SDA: 'R-D5', SCK: 'R-D18', MOSI: 'R-D23', MISO: 'R-D19', RST: 'R-D22' } },
};

function circuit(board: Board, skip: string[] = []): Circuit {
  const b = PINS[board];
  const parts: PlacedPart[] = [{ id: board, type: b.type, x: 0, y: 0 }, { id: 'rfid', type: 'rc522', x: 0, y: 0 }];
  const links: [string, string][] = [...Object.entries(b.spi), ['3V3', b.v], ['GND', b.gnd]];
  const wires = links.filter(([m]) => !skip.includes(m)).map(([m, p]) => ({ from: { part: 'rfid', pin: m }, to: { part: board, pin: p }, color: 'red' as const }));
  return withUsb({ parts, wires });
}

const SKETCH = (ss: number, rst: number) => `#include <SPI.h>
#include <MFRC522.h>
MFRC522 rfid(${ss}, ${rst});
void setup() {
  Serial.begin(9600);
  SPI.begin();
  rfid.PCD_Init();
  rfid.PCD_DumpVersionToSerial();
}
void loop() {
  if (!rfid.PICC_IsNewCardPresent()) return;
  if (!rfid.PICC_ReadCardSerial()) return;
  Serial.print("UID:");
  for (byte i = 0; i < rfid.uid.size; i++) {
    Serial.print(rfid.uid.uidByte[i] < 0x10 ? " 0" : " ");
    Serial.print(rfid.uid.uidByte[i], HEX);
  }
  Serial.println();
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}`;

const sketch = (board: Board) => (board === 'uno' ? SKETCH(10, 9) : SKETCH(5, 22));
const boot = (board: Board, c: Circuit) => (board === 'uno' ? bootUnoSource(sketch(board), c) : bootEspSource(sketch(board), c));

/** Penerjemah browser (dipakai saat kode diubah tanpa server kompilasi). */
function interp(board: Board, c: Circuit) {
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(c, board);
  const events: SimEvent[] = [];
  const engine = createInterpreter(sketch(board), board === 'uno' ? 'uno' : 'esp32', { clock, inputs, bus, emit: (e) => events.push(e) });
  return { inputs, bus, events, run: (ms: number) => runInterp(engine, ms, clock) };
}

for (const board of ['uno', 'esp'] as Board[]) {
  describe(`RFID RC522 di ${board}`, () => {
    test('membaca versi chip lalu UID kartu yang ditempel, sekali per tempelan', async () => {
      const s = await boot(board, circuit(board));
      s.run(300);
      expect(serialOf(s.events)).toContain('Firmware Version: 0x92');
      expect(serialOf(s.events)).not.toContain('UID');
      s.inputs.setValue('rfid', 2);
      s.inputs.setPressed('rfid', true);
      s.run(400);
      expect(serialOf(s.events).match(/UID: 93 5E 0B 1D/g)?.length).toBe(1);
      expect(s.bus.models.partStates(0).rfid).toMatchObject({ card: 'Kartu B', read: true });
      // Kartu diangkat lalu ditempel lagi: terbaca sekali lagi.
      s.inputs.setPressed('rfid', false);
      s.run(200);
      s.inputs.setValue('rfid', 1);
      s.inputs.setPressed('rfid', true);
      s.run(300);
      expect(serialOf(s.events)).toMatch(/UID: 93 5E 0B 1D\r?\nUID: 7A 3F 21 C4/);
    }, 60_000);

    test('penerjemah browser membaca UID yang sama', () => {
      const s = interp(board, circuit(board));
      s.run(300);
      expect(serialOf(s.events)).toContain('Firmware Version: 0x92 = v2.0');
      s.inputs.setValue('rfid', 3);
      s.inputs.setPressed('rfid', true);
      s.run(400);
      expect(serialOf(s.events).match(/UID: E4 12 8A 60/g)?.length).toBe(1);
    });

    test('tanpa kabel MISO program melihat chip tidak menjawab', async () => {
      const s = await boot(board, circuit(board, ['MISO']));
      s.run(300);
      expect(serialOf(s.events)).toContain('Communication failure');
    }, 60_000);
  });
}

describe('RFID RC522 di Raspberry Pi', () => {
  const pi = (skip: string[] = []): Circuit => {
    const pins: [string, string][] = [['SDA', 'P24'], ['SCK', 'P23'], ['MOSI', 'P19'], ['MISO', 'P21'], ['RST', 'P22'], ['3V3', 'P1'], ['GND', 'P6']];
    const wires = pins.filter(([m]) => !skip.includes(m)).map(([m, p]) => ({ from: { part: 'rfid', pin: m }, to: { part: 'pi', pin: p }, color: 'red' as const }));
    return withUsb({ parts: [{ id: 'pi', type: 'rpi4-b', x: 0, y: 0 }, { id: 'rfid', type: 'rc522', x: 0, y: 0 }], wires });
  };
  const SRC = `from mfrc522 import SimpleMFRC522
import RPi.GPIO as GPIO
reader = SimpleMFRC522()
try:
    print("Tempelkan kartu...")
    id = reader.read_id()
    print("ID:", id)
finally:
    GPIO.cleanup()
`;

  test('SimpleMFRC522.read_id menunggu kartu lalu memberi ID angka', async () => {
    const r = await runPiSource(SRC, pi(), 1500, (inputs) => {
      inputs.setValue('rfid', 1);
      inputs.setPressed('rfid', true);
    });
    // UID 7A 3F 21 C4 + BCC A0 → 0x7A3F21C4A0.
    expect(r.errors).toEqual([]);
    expect(r.serial).toContain(`ID: ${0x7a3f21c4a0}`);
  }, 60_000);

  test('tanpa MISO program terus menunggu kartu', async () => {
    const r = await runPiSource(SRC, pi(['MISO']), 800, (inputs) => {
      inputs.setValue('rfid', 1);
      inputs.setPressed('rfid', true);
    });
    expect(r.serial).toContain('Tempelkan kartu');
    expect(r.serial).not.toContain('ID:');
  }, 60_000);
});
