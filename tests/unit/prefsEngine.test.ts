// @vitest-environment node
// Preferences ESP32 di mesin wasm dan penerjemah: nilai bertahan dari satu run ke run berikutnya.
import { describe, expect, test } from 'vitest';
import { createInterpreter, runFor } from '../../src/sim/interp';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { SimBus } from '../../src/sim/bus';
import type { PrefData } from '../../src/sim/prefs';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit } from '../../src/circuit/types';
import { bootEspSource, serialOf } from './simHarness';

const CIRCUIT: Circuit = {
  parts: [{ id: 'esp', type: 'esp32-devkit-v1', x: 0, y: 0 }, { id: 'usb', type: 'usb-power', x: 0, y: 600 }],
  wires: [{ from: { part: 'usb', pin: 'USB' }, to: { part: 'esp', pin: 'USB' }, color: 'white' }],
};

const SKETCH = `#include <Preferences.h>
Preferences prefs;
void setup() {
  Serial.begin(115200);
  prefs.begin("boot", false);
  int n = prefs.getInt("hitung", 0) + 1;
  prefs.putInt("hitung", n);
  String nama = prefs.getString("nama", "belum ada");
  Serial.printf("Nyala ke-%d, nama %s, ada=%d\\n", n, nama.c_str(), prefs.isKey("nama"));
  prefs.putString("nama", "Budi");
  prefs.putFloat("suhu", 27.5);
  prefs.putBool("aktif", true);
  Serial.println(prefs.getFloat("suhu", 0), 1);
  prefs.end();
}
void loop() { delay(100); }
`;

const lastPrefs = (events: SimEvent[]) => events.filter((e): e is Extract<SimEvent, { t: 'prefs' }> => e.t === 'prefs').at(-1)?.data;

async function wasm(prefs?: PrefData) {
  const s = await bootEspSource(SKETCH, CIRCUIT, prefs);
  s.run(300);
  return { serial: serialOf(s.events), prefs: lastPrefs(s.events) };
}

function interp(prefs?: PrefData) {
  const events: SimEvent[] = [];
  const clock = new VirtualClock();
  const engine = createInterpreter(SKETCH, 'esp32', { clock, inputs: new MemoryInputs(), bus: new SimBus(CIRCUIT, 'esp'), emit: (e) => events.push(e), prefs });
  runFor(engine, 300, clock);
  return { serial: serialOf(events), prefs: lastPrefs(events) };
}

describe('Preferences bertahan antar run', () => {
  for (const [name, boot] of [['wasm', wasm], ['penerjemah', async (p?: PrefData) => interp(p)]] as const) {
    test(name, async () => {
      const first = await boot();
      expect(first.serial).toContain('Nyala ke-1, nama belum ada, ada=0');
      expect(first.serial).toContain('27.5');
      expect(first.prefs).toEqual({ boot: { hitung: { t: 'int', v: 1 }, nama: { t: 'str', v: 'Budi' }, suhu: { t: 'float', v: 27.5 }, aktif: { t: 'bool', v: 1 } } });
      const second = await boot(first.prefs);
      expect(second.serial).toContain('Nyala ke-2, nama Budi, ada=1');
      expect(second.prefs?.boot.hitung).toEqual({ t: 'int', v: 2 });
    }, 60_000);
  }
});
