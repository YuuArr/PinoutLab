import type { PartState } from '../art/types';
import type { Circuit, PlacedPart } from '../circuit/types';
import { KEYPAD_KEYS } from '../parts/modules';
import type { SimBus } from './bus';
import { ENV_SENSORS, envDoActive, isEnvSensor } from './envSensors';
import { Ds3231, localNowSeconds, RTC_ADDR } from './ds3231';
import { Hd44780 } from './hd44780';
import { Mfrc522 } from './mfrc522';
import { RFID_CARDS, uidText } from './rfidCards';
import { OLED_ADDR, Ssd1306 } from './ssd1306';
import { Tm1637 } from './tm1637';
import { Ds18b20, DS18B20_DEFAULT_C } from './onewire';
import type { Driver, NetLevel, Netlist } from './netlist';

/** Nilai bawaan masukan modul saat slider belum digeser. */
export const DEFAULTS = { light: 0.5, tempC: 28, humidity: 70, joy: 0.5 } as const;
/** Ambang pembanding LM393 modul LDR (posisi tengah potensiometer biru). */
const LDR_THRESHOLD = 0.5;
/** Waktu tahan keluaran HC-SR501 setelah gerakan terakhir (potensiometer Tx diputar ke minimum ± 3 s). */
export const PIR_HOLD_US = 3_000_000;
/** DHT22: lama LOW minimal dari board untuk membangunkan sensor (datasheet ≥ 1 ms; toleransi 0.8 ms). */
const DHT_WAKE_US = 800;
/** DHT22 tidak menjawab bila dibaca lagi kurang dari 2 detik. */
export const DHT_MIN_INTERVAL_US = 2_000_000;
/** Alamat I2C PCF8574 dengan A0–A2 terbuka. */
export const LCD_ADDR = 0x27;
/** 28BYJ-48: setengah langkah per putaran poros keluaran (gir 1:64). */
export const STEPPER_HALF_STEPS = 4096;
/** Jeda minimal antar setengah langkah; lebih cepat dari ini motor 5V tertahan (tidak berputar). */
export const STEPPER_MIN_STEP_US = 800;
/** Urutan setengah langkah IN1..IN4. */
const HALF_STEP = ['1000', '1100', '0100', '0110', '0010', '0011', '0001', '1001'];

interface Dht {
  part: PlacedPart;
  lowSince?: number;
  lastStart?: number;
  /** Tepi keluaran sensor: [waktu µs, level]. Setelah tepi terakhir sensor melepas jalur. */
  edges?: [number, 0 | 1][];
}

interface Pir {
  part: PlacedPart;
  lastMotion?: number;
}

interface Stepper {
  part: PlacedPart;
  index?: number;
  halfSteps: number;
  lastStepAt?: number;
  stalled: boolean;
}

interface Probe {
  part: PlacedPart;
  chip: Ds18b20;
}

/** Komponen I2C: LCD (PCF8574), OLED SSD1306, RTC DS3231. */
interface I2cChip {
  start(t: number, read: boolean): void;
  write(b: number): void;
  read(): number;
  stop(): void;
}

interface I2cDevice {
  part: PlacedPart;
  addr: number;
  chip: I2cChip;
}

interface Lcd {
  part: PlacedPart;
  chip: Hd44780;
}

interface Oled {
  part: PlacedPart;
  chip: Ssd1306;
}

interface Rtc {
  part: PlacedPart;
  chip: Ds3231;
}

interface Reader {
  part: PlacedPart;
  chip: Mfrc522;
  /** SDA (chip select) sedang ditahan LOW oleh board. */
  selected: boolean;
}

interface SegDisplay {
  part: PlacedPart;
  chip: Tm1637;
}

/** Bit sensor DHT22 untuk suhu dan kelembapan tertentu (resolusi 0.1). */
export function dhtFrame(tempC: number, humidity: number): number[] {
  const h = Math.round(Math.max(0, Math.min(100, humidity)) * 10);
  const tAbs = Math.round(Math.min(80, Math.abs(Math.max(-40, tempC))) * 10);
  const t = tempC < 0 ? tAbs | 0x8000 : tAbs;
  const bytes = [h >> 8, h & 0xff, t >> 8, t & 0xff];
  bytes.push(bytes.reduce((a, b) => a + b, 0) & 0xff);
  return bytes.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));
}

/** Tepi keluaran DHT22 setelah board melepas jalur pada waktu `release`. */
function dhtEdges(release: number, bits: number[]): [number, 0 | 1][] {
  const edges: [number, 0 | 1][] = [];
  let t = release + 30;
  edges.push([t, 0]);
  t += 80;
  edges.push([t, 1]);
  t += 80;
  for (const bit of bits) {
    edges.push([t, 0]);
    t += 50;
    edges.push([t, 1]);
    t += bit ? 70 : 26;
  }
  edges.push([t, 0]);
  edges.push([t + 50, 1]);
  return edges;
}

/** Model modul dan sensor tambahan: LDR, PIR, DHT22, LCD I2C, LED RGB, 7-segmen, keypad, joystick, relay, stepper. */
export class Devices {
  private readonly dhts: Dht[];
  private readonly pirs: Pir[];
  private readonly steppers: Stepper[];
  private readonly lcds: Lcd[];
  private readonly probes: Probe[];
  private readonly oleds: Oled[];
  private readonly rtcs: Rtc[];
  private readonly tm1637s: SegDisplay[];
  private readonly readers: Reader[];
  private readonly i2c: I2cDevice[];
  private i2cTarget?: I2cDevice;

  constructor(
    private readonly circuit: Circuit,
    private readonly bus: SimBus,
  ) {
    const of = (type: string) => circuit.parts.filter((p) => p.type === type);
    this.dhts = of('dht22').map((part) => ({ part }));
    this.pirs = of('pir').map((part) => ({ part }));
    this.steppers = of('stepper').map((part) => ({ part, halfSteps: 0, stalled: false }));
    this.lcds = of('lcd-i2c').map((part) => ({ part, chip: new Hd44780() }));
    this.probes = of('ds18b20').map((part) => ({ part, chip: new Ds18b20(part.id, () => this.bus.inputs.value(part.id) ?? DS18B20_DEFAULT_C) }));
    this.oleds = of('oled').map((part) => ({ part, chip: new Ssd1306() }));
    const start = localNowSeconds();
    this.rtcs = of('rtc').map((part) => ({ part, chip: new Ds3231(this.bus.inputs.value(`${part.id}.start`) ?? start) }));
    this.tm1637s = of('tm1637').map((part) => ({ part, chip: new Tm1637() }));
    this.readers = of('rc522').map((part) => ({ part, chip: new Mfrc522(), selected: false }));
    this.i2c = [
      ...this.lcds.map(({ part, chip }) => ({
        part,
        addr: LCD_ADDR,
        chip: { start: () => {}, write: (b: number) => chip.port(b), read: () => 0xff, stop: () => {} },
      })),
      ...this.oleds.map(({ part, chip }) => ({
        part,
        addr: OLED_ADDR,
        chip: { start: () => chip.start(), write: (b: number) => chip.write(b), read: () => 0xff, stop: () => {} },
      })),
      ...this.rtcs.map(({ part, chip }) => ({ part, addr: RTC_ADDR, chip })),
    ];
  }

  get active(): boolean {
    return this.dhts.length + this.pirs.length + this.steppers.length + this.probes.length + this.tm1637s.length + this.readers.length > 0;
  }

  private net(n: Netlist, part: string, pin: string): number {
    return n.netOf({ part, pin });
  }

  private powered(levels: Map<number, NetLevel>, n: Netlist, part: string, vcc = 'VCC', gnd = 'GND'): boolean {
    return levels.get(this.net(n, part, vcc))?.level === 1 && levels.get(this.net(n, part, gnd))?.level === 0;
  }

  /** Tegangan catu modul (0 bila tidak bertenaga). */
  private supplyVolts(levels: Map<number, NetLevel>, n: Netlist, part: string, vcc = 'VCC', gnd = 'GND'): number {
    if (!this.powered(levels, n, part, vcc, gnd)) return 0;
    return this.bus.driverVolts(levels.get(this.net(n, part, vcc))!);
  }

  /** Net yang sama atau satu resistor dari net lain. */
  private near(n: Netlist, a: number, b: number): boolean {
    return a === b || n.resistorEdges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  }

  /** Board menahan net ini LOW dengan pin keluaran. */
  private boardHoldsLow(n: Netlist, net: number): boolean {
    for (const [pin, p] of this.bus.pins) {
      if (p.mode === 'output' && p.level === 0 && !p.pwm && this.near(n, n.netOf(this.bus.ref(pin)), net)) return true;
    }
    return false;
  }

  onChange(tUs: number, n: Netlist, levels: Map<number, NetLevel>): void {
    for (const d of this.dhts) this.watchDht(d, tUs, n, levels);
    for (const s of this.steppers) this.watchStepper(s, tUs, n, levels);
    for (const p of this.probes) {
      if (!this.powered(levels, n, p.part.id)) continue;
      if (this.boardHoldsLow(n, this.net(n, p.part.id, 'DAT'))) p.chip.fall(tUs);
      else p.chip.rise(tUs);
    }
    for (const r of this.readers) {
      const low = this.boardHoldsLow(n, this.net(n, r.part.id, 'SDA'));
      if (low && !r.selected) r.chip.select();
      if (!low && r.selected) r.chip.deselect();
      r.selected = low;
    }
    for (const d of this.tm1637s) {
      if (!this.powered(levels, n, d.part.id)) continue;
      const clk = this.boardHoldsLow(n, this.net(n, d.part.id, 'CLK')) ? 0 : 1;
      const dio = this.boardHoldsLow(n, this.net(n, d.part.id, 'DIO')) ? 0 : 1;
      d.chip.lines(clk, dio);
    }
  }

  private watchDht(d: Dht, t: number, n: Netlist, levels: Map<number, NetLevel>): void {
    const data = this.net(n, d.part.id, 'DATA');
    const low = this.boardHoldsLow(n, data);
    if (low && d.lowSince === undefined) {
      d.lowSince = t;
      d.edges = undefined;
    }
    if (low || d.lowSince === undefined) return;
    const held = t - d.lowSince;
    d.lowSince = undefined;
    if (held < DHT_WAKE_US || !this.powered(levels, n, d.part.id)) return;
    if (d.lastStart !== undefined && t - d.lastStart < DHT_MIN_INTERVAL_US) return;
    d.lastStart = t;
    d.edges = dhtEdges(t, dhtFrame(this.tempOf(d.part.id), this.humidityOf(d.part.id)));
  }

  private watchStepper(s: Stepper, t: number, n: Netlist, levels: Map<number, NetLevel>): void {
    if (!this.powered(levels, n, s.part.id)) return;
    const pattern = this.coils(s.part.id, n, levels);
    const index = HALF_STEP.indexOf(pattern);
    if (index < 0 || index === s.index) return;
    if (s.index !== undefined) {
      const delta = (index - s.index + 8) % 8;
      const step = delta === 4 ? 0 : delta < 4 ? delta : delta - 8;
      const tooFast = s.lastStepAt !== undefined && t - s.lastStepAt < STEPPER_MIN_STEP_US;
      s.stalled = tooFast;
      if (!tooFast) s.halfSteps += step;
    }
    s.lastStepAt = t;
    s.index = index;
  }

  private coils(id: string, n: Netlist, levels: Map<number, NetLevel>): string {
    return ['IN1', 'IN2', 'IN3', 'IN4'].map((p) => (levels.get(this.net(n, id, p))?.level === 1 ? '1' : '0')).join('');
  }

  private tempOf(id: string): number {
    return this.bus.inputs.value(id) ?? DEFAULTS.tempC;
  }

  private humidityOf(id: string): number {
    return this.bus.inputs.value(`${id}.h`) ?? DEFAULTS.humidity;
  }

  private motion(p: Pir, t: number): boolean {
    if (this.bus.inputs.pressed().has(p.part.id)) p.lastMotion = t;
    return p.lastMotion !== undefined && t - p.lastMotion < PIR_HOLD_US;
  }

  /** Waktu perubahan keluaran berikutnya (tepi DATA DHT22, akhir tahan PIR). */
  nextTransition(t: number): number | undefined {
    let next: number | undefined;
    const offer = (at: number) => {
      if (at > t && (next === undefined || at < next)) next = at;
    };
    for (const d of this.dhts) for (const [at] of d.edges ?? []) offer(at);
    for (const p of this.pirs) if (p.lastMotion !== undefined) offer(p.lastMotion + PIR_HOLD_US);
    for (const p of this.probes) {
      const e = p.chip.nextEdge(t);
      if (e !== undefined) offer(e);
    }
    return next;
  }

  drivers(t: number, n: Netlist, levels: () => Map<number, NetLevel>): Driver[] {
    const ds: Driver[] = [];
    const lv = levels();
    for (const d of this.dhts) {
      if (!this.powered(lv, n, d.part.id)) continue;
      const net = this.net(n, d.part.id, 'DATA');
      // Pull-up 10 kΩ di modul.
      ds.push({ net, level: 1, kind: 'rail', cost: 1, source: `${d.part.id}.DATA` });
      let level: 0 | 1 | undefined;
      for (const [at, l] of d.edges ?? []) if (at <= t) level = l;
      if (level === 0) ds.push({ net, level: 0, kind: 'signal', source: `${d.part.id}.DATA` });
    }
    for (const p of this.probes) {
      if (!this.powered(lv, n, p.part.id)) continue;
      const net = this.net(n, p.part.id, 'DAT');
      // Pull-up 4.7 kΩ di papan adaptor.
      ds.push({ net, level: 1, kind: 'rail', cost: 1, source: `${p.part.id}.DAT` });
      if (p.chip.holdsLow(t)) ds.push({ net, level: 0, kind: 'signal', source: `${p.part.id}.DAT` });
    }
    for (const d of this.tm1637s) {
      if (!this.powered(lv, n, d.part.id)) continue;
      // Pull-up 10 kΩ di modul pada CLK dan DIO.
      for (const pin of ['CLK', 'DIO']) ds.push({ net: this.net(n, d.part.id, pin), level: 1, kind: 'rail', cost: 1, source: `${d.part.id}.${pin}` });
      if (d.chip.holdsDio) ds.push({ net: this.net(n, d.part.id, 'DIO'), level: 0, kind: 'signal', source: `${d.part.id}.DIO` });
    }
    for (const p of this.pirs) {
      if (!this.powered(lv, n, p.part.id)) continue;
      ds.push({ net: this.net(n, p.part.id, 'OUT'), level: this.motion(p, t) ? 1 : 0, kind: 'signal', source: `${p.part.id}.OUT` });
    }
    for (const part of this.circuit.parts.filter((p) => p.type === 'ldr-module')) {
      if (!this.powered(lv, n, part.id)) continue;
      const bright = (this.bus.inputs.value(part.id) ?? DEFAULTS.light) >= LDR_THRESHOLD;
      ds.push({ net: this.net(n, part.id, 'DO'), level: bright ? 0 : 1, kind: 'signal', source: `${part.id}.DO` });
    }
    for (const part of this.circuit.parts.filter((p) => isEnvSensor(p.type) && ENV_SENSORS[p.type].doThreshold !== undefined)) {
      if (!this.powered(lv, n, part.id)) continue;
      const active = envDoActive(part.type, this.envValue(part));
      ds.push({ net: this.net(n, part.id, 'DO'), level: active ? 0 : 1, kind: 'signal', source: `${part.id}.DO` });
    }
    return ds;
  }

  /** Nilai slider sensor lingkungan (0..1). */
  private envValue(part: PlacedPart): number {
    return Math.max(0, Math.min(1, this.bus.inputs.value(part.id) ?? ENV_SENSORS[part.type].initial));
  }

  /** Tegangan analog AO LDR, VRx/VRy joystick, dan AO/S sensor lingkungan. */
  analogAt(net: number, t: number): number | undefined {
    const n = this.bus.netlist();
    for (const part of this.circuit.parts) {
      if (isEnvSensor(part.type) && this.net(n, part.id, ENV_SENSORS[part.type].aoPin) === net) {
        return this.supplyVolts(this.bus.levels(t), n, part.id) * ENV_SENSORS[part.type].ao(this.envValue(part));
      }
      if (part.type === 'ldr-module' && this.net(n, part.id, 'AO') === net) {
        const v = this.supplyVolts(this.bus.levels(t), n, part.id);
        return v * (1 - Math.max(0, Math.min(1, this.bus.inputs.value(part.id) ?? DEFAULTS.light)));
      }
      if (part.type === 'joystick') {
        const axis = this.net(n, part.id, 'VRx') === net ? 'x' : this.net(n, part.id, 'VRy') === net ? 'y' : undefined;
        if (!axis) continue;
        const v = this.supplyVolts(this.bus.levels(t), n, part.id, '5V', 'GND');
        return v * Math.max(0, Math.min(1, this.bus.inputs.value(`${part.id}.${axis}`) ?? DEFAULTS.joy));
      }
    }
    return undefined;
  }

  // ---- I2C (LCD PCF8574, OLED SSD1306, RTC DS3231)
  /** Board memulai transaksi ke alamat `addr` lewat pin SDA/SCL-nya. true = ada yang menjawab ACK. */
  i2cConnect(addr: number, sdaPin: string, sclPin: string, t: number, read = false): boolean {
    const n = this.bus.netlist();
    const levels = this.bus.levels(t);
    const sda = n.netOf(this.bus.ref(sdaPin));
    const scl = n.netOf(this.bus.ref(sclPin));
    this.i2cTarget = this.i2c.find(
      (d) =>
        d.addr === addr &&
        this.near(n, this.net(n, d.part.id, 'SDA'), sda) &&
        this.near(n, this.net(n, d.part.id, 'SCL'), scl) &&
        this.powered(levels, n, d.part.id),
    );
    this.i2cTarget?.chip.start(t, read);
    return this.i2cTarget !== undefined;
  }

  i2cWrite(byte: number): boolean {
    this.i2cTarget?.chip.write(byte);
    return this.i2cTarget !== undefined;
  }

  /** Satu byte dari perangkat yang sedang dibaca (0xFF bila tidak ada: jalur ditarik pull-up). */
  i2cRead(): number {
    return this.i2cTarget?.chip.read() ?? 0xff;
  }

  i2cStop(): void {
    this.i2cTarget?.chip.stop();
    this.i2cTarget = undefined;
  }

  // ---- SPI (RC522)
  /** Kartu yang sedang ditempelkan ke pembaca ini dari panel Masukan. */
  private cardOf(id: string): readonly number[] | undefined {
    if (!this.bus.inputs.pressed().has(id)) return undefined;
    return RFID_CARDS[(this.bus.inputs.value(id) ?? 1) - 1]?.uid;
  }

  /** Pembaca yang jalur SCK/MOSI/MISO-nya tersambung ke pin board ini, bertenaga, dan tidak di-reset. */
  private spiReaders(sckPin: string, mosiPin: string, misoPin: string, t: number): Reader[] {
    const n = this.bus.netlist();
    const levels = this.bus.levels(t);
    const on = (pin: string, part: string, partPin: string) => this.near(n, n.netOf(this.bus.ref(pin)), this.net(n, part, partPin));
    return this.readers.filter(
      (r) =>
        on(sckPin, r.part.id, 'SCK') &&
        on(mosiPin, r.part.id, 'MOSI') &&
        on(misoPin, r.part.id, 'MISO') &&
        this.powered(levels, n, r.part.id, '3V3') &&
        !this.boardHoldsLow(n, this.net(n, r.part.id, 'RST')),
    );
  }

  /** Satu byte SPI dengan chip select dari pin GPIO board (Uno, ESP32, ATmega, penerjemah). Tanpa pembaca: 0x00. */
  spiTransfer(byte: number, sckPin: string, mosiPin: string, misoPin: string, t: number): number {
    const n = this.bus.netlist();
    const r = this.spiReaders(sckPin, mosiPin, misoPin, t).find((x) => this.boardHoldsLow(n, this.net(n, x.part.id, 'SDA')));
    if (!r) return 0;
    if (!r.selected) {
      r.chip.select();
      r.selected = true;
    }
    r.chip.setCard(this.cardOf(r.part.id));
    return r.chip.transfer(byte & 0xff);
  }

  /** Satu transaksi SPI dengan chip select perangkat keras (spidev Raspberry Pi: CE0/CE1). */
  spiFrame(bytes: readonly number[], sckPin: string, mosiPin: string, misoPin: string, csPin: string, t: number): number[] {
    const n = this.bus.netlist();
    const cs = n.netOf(this.bus.ref(csPin));
    const r = this.spiReaders(sckPin, mosiPin, misoPin, t).find((x) => this.near(n, this.net(n, x.part.id, 'SDA'), cs));
    if (!r) return bytes.map(() => 0);
    r.chip.setCard(this.cardOf(r.part.id));
    r.chip.select();
    const out = bytes.map((b) => r.chip.transfer(b & 0xff));
    r.chip.deselect();
    return out;
  }

  /** Pesan bila program memakai fitur RC522 yang belum dimodelkan (sekali per pembaca). */
  takeRfidWarning(): string | undefined {
    for (const r of this.readers) {
      const w = r.chip.unsupported;
      if (w) {
        r.chip.unsupported = undefined;
        return w;
      }
    }
    return undefined;
  }

  /** Pembacaan DHT22 tingkat tinggi (ESP32/Raspberry Pi/penerjemah): nilai bila sensor tersambung dan bertenaga. */
  readDht(pin: string, t: number): { tempC: number; humidity: number } | undefined {
    const n = this.bus.netlist();
    const net = n.netOf(this.bus.ref(pin));
    const levels = this.bus.levels(t);
    const d = this.dhts.find((x) => this.near(n, this.net(n, x.part.id, 'DATA'), net) && this.powered(levels, n, x.part.id));
    if (!d) return undefined;
    return { tempC: Math.round(this.tempOf(d.part.id) * 10) / 10, humidity: Math.round(this.humidityOf(d.part.id) * 10) / 10 };
  }

  /** Pembacaan DS18B20 tingkat tinggi (ESP32/Raspberry Pi/penerjemah): °C bila probe tersambung dan bertenaga. */
  readDs18b20(pin: string, t: number): number | undefined {
    const n = this.bus.netlist();
    const net = n.netOf(this.bus.ref(pin));
    const levels = this.bus.levels(t);
    const p = this.probes.find((x) => this.near(n, this.net(n, x.part.id, 'DAT'), net) && this.powered(levels, n, x.part.id));
    return p?.chip.readNow();
  }

  /** Jumlah probe DS18B20 yang tersambung dan bertenaga di pin ini. */
  countDs18b20(pin: string, t: number): number {
    const n = this.bus.netlist();
    const net = n.netOf(this.bus.ref(pin));
    const levels = this.bus.levels(t);
    return this.probes.filter((x) => this.near(n, this.net(n, x.part.id, 'DAT'), net) && this.powered(levels, n, x.part.id)).length;
  }

  /** State gambar part tambahan; undefined = bukan part di sini. */
  state(part: PlacedPart, t: number, n: Netlist, levels: Map<number, NetLevel>, pwmDuty: (lv: NetLevel | undefined) => number): PartState | undefined {
    const id = part.id;
    const lv = (pin: string) => levels.get(this.net(n, id, pin));
    const inputs = this.bus.inputs;
    if (isEnvSensor(part.type)) {
      const powered = this.powered(levels, n, id);
      const level = this.envValue(part);
      return { level, powered, doLow: powered && envDoActive(part.type, level) };
    }
    switch (part.type) {
      case 'ds18b20':
        return { tempC: this.bus.inputs.value(id) ?? DS18B20_DEFAULT_C, powered: this.powered(levels, n, id) };
      case 'dht22':
        return { tempC: this.tempOf(id), humidity: this.humidityOf(id), powered: this.powered(levels, n, id) };
      case 'ldr-module': {
        const powered = this.powered(levels, n, id);
        const light = inputs.value(id) ?? DEFAULTS.light;
        return { light, powered, doLow: powered && light >= LDR_THRESHOLD };
      }
      case 'pir': {
        const p = this.pirs.find((x) => x.part.id === id)!;
        const powered = this.powered(levels, n, id);
        return { motion: inputs.pressed().has(id), out: powered && this.motion(p, t), powered };
      }
      case 'lcd-i2c': {
        const chip = this.lcds.find((x) => x.part.id === id)!.chip;
        return { powered: this.powered(levels, n, id), backlight: chip.backlight, displayOn: chip.displayOn, line0: chip.line(0), line1: chip.line(1), cgram: chip.cgramHex() };
      }
      case 'oled': {
        const chip = this.oleds.find((x) => x.part.id === id)!.chip;
        const powered = this.powered(levels, n, id);
        return { powered, on: powered && chip.on, invert: chip.invert, fb: powered ? chip.hex() : '' };
      }
      case 'rtc': {
        const chip = this.rtcs.find((x) => x.part.id === id)!.chip;
        const c = new Date(Date.UTC(2000, 0, 1) + chip.seconds(t) * 1000).toISOString();
        return { powered: this.powered(levels, n, id), date: c.slice(0, 10), time: c.slice(11, 19) };
      }
      case 'tm1637': {
        const chip = this.tm1637s.find((x) => x.part.id === id)!.chip;
        const powered = this.powered(levels, n, id);
        return { powered, on: powered && chip.on, brightness: chip.brightness, digits: powered ? chip.text() : '' };
      }
      case 'rc522': {
        const r = this.readers.find((x) => x.part.id === id)!;
        const powered = this.powered(levels, n, id, '3V3');
        const idx = inputs.pressed().has(id) ? (inputs.value(id) ?? 1) - 1 : -1;
        const card = RFID_CARDS[idx];
        return { powered, card: card?.name ?? '', uid: card ? uidText(card.uid) : '', read: !!card && r.chip.cardRead };
      }
      case 'rgb-led': {
        const k = lv('K')?.level === 0;
        const ch = (pin: string) => (k && lv(pin)?.level === 1 ? pwmDuty(lv(pin)) : 0);
        return { r: ch('R'), g: ch('G'), b: ch('B') };
      }
      case 'seven-seg': {
        const com = lv('COM1')?.level === 0;
        const segs = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].filter((s) => com && lv(s)?.level === 1).join('');
        return { segments: segs + (com && lv('dp')?.level === 1 ? '.' : '') };
      }
      case 'keypad-4x4': {
        const k = inputs.pressed().has(id) ? inputs.value(id) : undefined;
        return { key: k !== undefined && KEYPAD_KEYS[k] ? KEYPAD_KEYS[k] : '' };
      }
      case 'joystick':
        return { x: inputs.value(`${id}.x`) ?? DEFAULTS.joy, y: inputs.value(`${id}.y`) ?? DEFAULTS.joy, pressed: inputs.pressed().has(id) };
      case 'relay':
        return { on: this.powered(levels, n, id) && lv('IN')?.level === 1, powered: this.powered(levels, n, id) };
      case 'stepper': {
        const s = this.steppers.find((x) => x.part.id === id)!;
        const angle = (((s.halfSteps * 360) / STEPPER_HALF_STEPS) % 360 + 360) % 360;
        return { angle: Math.round(angle * 10) / 10, halfSteps: s.halfSteps, coils: this.coils(id, n, levels), stalled: s.stalled, powered: this.powered(levels, n, id) };
      }
      default:
        return undefined;
    }
  }
}
