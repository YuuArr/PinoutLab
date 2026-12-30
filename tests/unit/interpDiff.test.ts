// @vitest-environment node
// Penerjemah dibandingkan dengan program asli hasil kompilasi untuk setiap proyek bawaan:
// keluaran Serial/Bluetooth/Telegram dan urutan perubahan pin harus sama.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createAvr } from '../../src/sim/avr/runtime';
import { createEsp32, runFor as runEsp32 } from '../../src/sim/esp32/runtime';
import { createInterpreter, runFor as runInterp } from '../../src/sim/interp';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { SimBus, type LevelChange } from '../../src/sim/bus';
import type { CompileBoard } from '../../src/sim/boards';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit } from '../../src/circuit/types';

interface Case {
  slug: string;
  file: string;
  board: CompileBoard;
  ms: number;
  /** Masukan yang sama untuk kedua mesin. */
  prepare?: (inputs: MemoryInputs, bus: SimBus) => void;
  /** false: jangan bandingkan urutan perubahan pin (hanya keadaan akhir). */
  pinTiming?: boolean;
}

/** Tombol "btn" ditekan sejak awal dan dilepas begitu pin buzzer pertama kali HIGH. */
function releaseOnBuzzer(pin: string) {
  return (inputs: MemoryInputs, bus: SimBus) => {
    inputs.setPressed('btn', true);
    const base = inputs.pressed.bind(inputs);
    inputs.pressed = () => (bus.history.some((h) => h.pin === pin && h.level === 1) ? new Set<string>() : base());
  };
}

/** Permintaan dari Browser HP virtual, diproses setelah server.begin(). */
function requests(...list: [string, [string, string][]?][]) {
  return (inputs: MemoryInputs) => list.forEach(([path, args = []], i) => inputs.pushHttp({ id: i + 1, method: 'GET', path, args }));
}

const CASES: Case[] = [
  { slug: 'rk-010', file: 'blink.ino', board: 'uno', ms: 2900 },
  { slug: 'rk-012', file: 'palang_pintu.ino', board: 'uno', ms: 2000, prepare: (i) => i.setValue('hc', 12) },
  { slug: 'rk-013', file: 'dimmer.ino', board: 'uno', ms: 1000, prepare: (i) => i.setValue('pot', 0.3) },
  { slug: 'rk-030', file: 'tombol_led.ino', board: 'esp32', ms: 1000, prepare: (i) => i.setPressed('btn', true) },
  { slug: 'rk-031', file: 'mobil_bluetooth.ino', board: 'esp32', ms: 1500, prepare: (i) => i.push('bt', 'FLRBS') },
  { slug: 'rk-034', file: 'alarm_telegram.ino', board: 'esp32', ms: 3000, prepare: (i) => i.setValue('hc', 10) },
  { slug: 'rk-040', file: 'kedip_register.c', board: 'atmega328p', ms: 2500 },
  { slug: 'rk-014', file: 'lampu_lalu_lintas.ino', board: 'uno', ms: 7500 },
  { slug: 'rk-015', file: 'lampu_berjalan.ino', board: 'uno', ms: 2000 },
  { slug: 'rk-016', file: 'tombol_saklar.ino', board: 'uno', ms: 500, prepare: (i) => i.setPressed('btn', true) },
  { slug: 'rk-017', file: 'morse.ino', board: 'uno', ms: 6000, prepare: (i) => i.push('serial', 'e') },
  { slug: 'rk-018', file: 'alarm_parkir.ino', board: 'uno', ms: 1900, prepare: (i) => i.setValue('hc', 30) },
  { slug: 'rk-019', file: 'servo_potensio.ino', board: 'uno', ms: 1000, prepare: (i) => i.setValue('pot', 0.5) },
  { slug: 'rk-020', file: 'bar_led.ino', board: 'uno', ms: 500, prepare: (i) => i.setValue('pot', 0.6) },
  { slug: 'rk-021', file: 'kunci_kombinasi.ino', board: 'uno', ms: 500 },
  { slug: 'rk-022', file: 'kecepatan_motor.ino', board: 'uno', ms: 500, prepare: (i) => i.setValue('pot', 0.5) },
  { slug: 'rk-023', file: 'serial_led.ino', board: 'uno', ms: 1500, prepare: (i) => i.push('serial', 'MERAH\nsemua\nxyz\n'),
    // Di program asli tiap huruf tiba lewat UART 9600 baud (±1 ms per huruf), di penerjemah seketika.
    pinTiming: false },
  // Satu napas = 2 × 256 × 4 ms; berhenti tepat di akhir putaran loop().
  { slug: 'rk-032', file: 'led_napas.ino', board: 'esp32', ms: 2048 },
  // Satu putaran loop() RK-033 dan RK-038 lama; tombol dilepas begitu buzzer berbunyi, supaya hanya satu putaran
  // yang berjalan (runFor ESP32 di tes menyelesaikan loop() yang sedang berjalan walau melewati batas waktu).
  { slug: 'rk-033', file: 'penyeberangan.ino', board: 'esp32', ms: 9000, prepare: releaseOnBuzzer('R-D19') },
  { slug: 'rk-035', file: 'lampu_bluetooth.ino', board: 'esp32', ms: 1000, prepare: (i) => i.push('bt', '1A0x3') },
  { slug: 'rk-036', file: 'kipas_bluetooth.ino', board: 'esp32', ms: 500, prepare: (i) => i.push('bt', '2') },
  { slug: 'rk-037', file: 'servo_potensio_esp32.ino', board: 'esp32', ms: 500, prepare: (i) => i.setValue('pot', 0.5) },
  { slug: 'rk-038', file: 'bel_telegram.ino', board: 'esp32', ms: 3000, prepare: releaseOnBuzzer('R-D19') },
  { slug: 'rk-039', file: 'penghitung_pengunjung.ino', board: 'esp32', ms: 1000, prepare: (i) => i.setValue('hc', 30) },
  { slug: 'rk-146', file: 'lampu_web.ino', board: 'esp32', ms: 2600, prepare: requests(['/'], ['/on'], ['/apa']) },
  { slug: 'rk-147', file: 'monitor_suhu_web.ino', board: 'esp32', ms: 2600, prepare: (i) => { i.setValue('dht', 28); requests(['/'], ['/data'])(i); } },
  { slug: 'rk-148', file: 'servo_wifi_ap.ino', board: 'esp32', ms: 900, prepare: requests(['/'], ['/servo', [['sudut', '30']]], ['/servo'], ['/servo', [['sudut', '500']]]) },
  { slug: 'rk-149', file: 'absensi_rfid.ino', board: 'esp32', ms: 2900, prepare: (i) => { i.setValue('rfid', 2); i.setPressed('rfid', true); requests(['/'], ['/data'])(i); } },
  { slug: 'rk-150', file: 'smart_home.ino', board: 'esp32', ms: 3000, prepare: (i) => { i.setValue('ldr', 0.1); i.setValue('dht', 27); requests(['/data'], ['/atur', [['alarm', '1'], ['ambang', '40']]])(i); i.setPressed('pir', true); } },
  { slug: 'rk-151', file: 'parkir_pintar.ino', board: 'esp32', ms: 3000, prepare: (i) => { i.setValue('hcM', 8); i.setValue('hc1', 5); i.setValue('hc2', 100); requests(['/'], ['/data'])(i); } },
];

const TOLERANCE_US = 3000;

interface Trace {
  bus: SimBus;
  events: SimEvent[];
  history: LevelChange[];
  pins: SimBus['pins'];
}

function setup(c: Case) {
  const circuit = JSON.parse(readFileSync(`src/content/projects/${c.slug}/circuit.json`, 'utf8')) as Circuit;
  const boardId = circuit.parts.find((p) => ['esp32-devkit-v1', 'arduino-uno-r3', 'atmega328p-dip28'].includes(p.type))!.id;
  const inputs = new MemoryInputs();
  const bus = new SimBus(circuit, boardId);
  c.prepare?.(inputs, bus);
  const events: SimEvent[] = [];
  return { inputs, bus, events, emit: (e: SimEvent) => events.push(e) };
}

async function real(c: Case): Promise<Trace> {
  const s = setup(c);
  const ext = c.board === 'esp32' ? 'wasm' : 'hex';
  const data = readFileSync(`public/compiled/${c.slug}.${ext}`);
  if (c.board === 'esp32') {
    const clock = new VirtualClock();
    const engine = await createEsp32(new Uint8Array(data), { clock, inputs: s.inputs, bus: s.bus, emit: s.emit });
    runEsp32(engine, c.ms, clock);
  } else {
    const engine = createAvr(data.toString('utf8'), { inputs: s.inputs, bus: s.bus, emit: s.emit }, c.board);
    engine.run(c.ms);
  }
  return { bus: s.bus, events: s.events, history: s.bus.history, pins: s.bus.pins };
}

function interp(c: Case): Trace {
  const s = setup(c);
  const clock = new VirtualClock();
  const engine = createInterpreter(readFileSync(`src/content/projects/${c.slug}/${c.file}`, 'utf8'), c.board, { clock, inputs: s.inputs, bus: s.bus, emit: s.emit });
  runInterp(engine, c.ms, clock);
  return { bus: s.bus, events: s.events, history: s.bus.history, pins: s.bus.pins };
}

const text = (events: SimEvent[], kind: 'serial' | 'bt') => events.flatMap((e) => (e.t === kind ? [e.text] : [])).join('');
const others = (events: SimEvent[]) => events.filter((e) => e.t === 'telegram' || e.t === 'wifi' || e.t === 'web' || e.t === 'http' || e.t === 'bt-begin' || e.t === 'warn' || e.t === 'error');

/** Keadaan komponen (sudut servo, LED, motor) pada waktu t, dibulatkan agar beda kecil waktu tidak berpengaruh. */
function partsAt(bus: SimBus, tUs: number): unknown {
  return JSON.parse(JSON.stringify(bus.models.partStates(tUs), (k, v: unknown) => {
    if (typeof v !== 'number') return v;
    // Lebar pulsa servo dari kedua mesin bisa beda beberapa µs (≈ 0,1°).
    return k === 'servoAngle' ? Math.round(v) : Math.round(v * 10) / 10;
  }));
}

/** Perubahan pin sebelum `endUs - TOLERANCE`, dikelompokkan per pin. */
function byPin(history: LevelChange[], endUs: number): Map<string, LevelChange[]> {
  const out = new Map<string, LevelChange[]>();
  for (const h of history) {
    if (h.t > endUs - TOLERANCE_US) continue;
    const list = out.get(h.pin) ?? [];
    if (list.at(-1)?.level !== h.level) list.push(h);
    out.set(h.pin, list);
  }
  return out;
}

describe('penerjemah sama dengan program asli', () => {
  for (const c of CASES) {
    test(`${c.slug} (${c.board})`, async () => {
      const a = await real(c);
      const b = interp(c);
      expect(text(b.events, 'serial')).toBe(text(a.events, 'serial'));
      expect(text(b.events, 'bt')).toBe(text(a.events, 'bt'));
      expect(others(b.events)).toEqual(others(a.events));

      const endUs = c.ms * 1000;
      // Pin servo di Uno: program asli membuat pulsa lewat interrupt, penerjemah lewat PWM. Sudutnya dibandingkan di bawah.
      const pulsed = new Set([...b.pins].filter(([p, o]) => o.pwm && !a.pins.get(p)?.pwm).map(([p]) => p));
      const pa = byPin(a.history.filter((h) => !pulsed.has(h.pin)), endUs);
      const pb = byPin(b.history.filter((h) => !pulsed.has(h.pin)), endUs);
      expect([...pb.keys()].sort()).toEqual([...pa.keys()].sort());

      for (const [pin, list] of c.pinTiming === false ? [] : pa) {
        const other = pb.get(pin)!;
        expect(other.map((h) => h.level), pin).toEqual(list.map((h) => h.level));
        other.forEach((h, i) => expect(Math.abs(h.t - list[i].t), `${pin} #${i}`).toBeLessThanOrEqual(TOLERANCE_US + list[i].t * 0.002));
      }
      expect(partsAt(b.bus, endUs)).toEqual(partsAt(a.bus, endUs));
      for (const [pin, out] of a.pins) {
        if (pulsed.has(pin)) continue;
        const mine = b.pins.get(pin);
        expect(mine?.mode, pin).toBe(out.mode);
        expect(mine?.pwm?.freq ?? 0, `${pin} pwm`).toBeCloseTo(out.pwm?.freq ?? 0, 0);
        expect(mine?.pwm?.duty ?? 0, `${pin} duty`).toBeCloseTo(out.pwm?.duty ?? 0, 2);
      }
    }, 60_000);
  }
});
