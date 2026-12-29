import type { Circuit, PinRef } from '../circuit/types';
import type { PartId, Voltage } from '../geometry/types';
import { findPin, getPart } from '../parts/registry';
import type { InputChannel } from './inputs';
import { MemoryInputs } from './inputs';
import { Models } from './models';
import { buildNetlist, resolveLevels, type Driver, type NetLevel, type Netlist } from './netlist';
import { isBoardPowered, regulatedL298n } from './power';
import type { TraceEvent } from './pinTrace';

export type PinMode = 'input' | 'output' | 'pullup' | 'pulldown';

export interface PinOut {
  mode: PinMode;
  level: 0 | 1;
  /** PWM aktif: frekuensi Hz dan duty 0..1. */
  pwm?: { freq: number; duty: number };
  tone?: number;
}

export interface LevelChange {
  t: number;
  pin: string;
  level: 0 | 1;
}

const VOLTS: Record<Voltage, number> = { '3V3': 3.3, '5V': 5, VIN: 5, none: 0 };
/** Board yang pin daya-nya menjadi sumber (dev board bertenaga USB). */
const POWERED_BOARDS: PartId[] = ['esp32-devkit-v1', 'arduino-uno-r3', 'rpi4-b'];
/** Part lain yang menjadi sumber daya: id pin + → level 1, − → level 0. */
const SUPPLIES: Partial<Record<PartId, { high: string[]; low: string[] }>> = {
  'power-5v': { high: ['5V', '3V3'], low: ['GND'] },
  'battery-2x18650': { high: ['P'], low: ['N'] },
};
const HISTORY_LIMIT = 5000;

/**
 * Bus sinyal: menyimpan keluaran pin board, menghitung level setiap net, dan meneruskan
 * perubahan ke model komponen. Semua id pin di sini adalah id pin board (mis. "R-D2", "D13", "P19").
 */
export class SimBus {
  readonly pins = new Map<string, PinOut>();
  readonly history: LevelChange[] = [];
  /** Pengamat perubahan pin board untuk log aktivitas di Serial Monitor. */
  trace?: (e: TraceEvent) => void;
  readonly models: Models;
  inputs: InputChannel = new MemoryInputs();
  private cache?: { key: string; netlist: Netlist };
  private readonly boardType: PartId;
  readonly logicVolts: number;

  constructor(
    readonly circuit: Circuit,
    readonly boardId: string,
  ) {
    const board = circuit.parts.find((p) => p.id === boardId);
    if (!board) throw new Error(`Board "${boardId}" tidak ada di rangkaian.`);
    this.boardType = board.type;
    this.logicVolts = board.type === 'esp32-devkit-v1' || board.type === 'rpi4-b' ? 3.3 : 5;
    this.keypads = circuit.parts.filter((p) => p.type === 'keypad-4x4').map((p) => p.id);
    this.models = new Models(circuit, this);
  }

  ref(pin: string): PinRef {
    return { part: this.boardId, pin };
  }

  /** Board mendapat daya dari adaptor USB atau sumber di pin masukan dayanya. */
  boardPowered(): boolean {
    const n = this.netlist();
    if (this.powerCache?.n !== n) this.powerCache = { n, ok: isBoardPowered(this.circuit, this.boardId, n) };
    return this.powerCache.ok;
  }
  private powerCache?: { n: Netlist; ok: boolean };

  private readonly keypads: string[];

  netlist(): Netlist {
    const pressed = [...this.inputs.pressed()].sort();
    const keys = this.keypads.filter((id) => pressed.includes(id)).map((id) => `${id}=${this.inputs.value(id)}`);
    const key = `${pressed.join(',')}|${keys.join(',')}`;
    if (this.cache?.key !== key) {
      const keyOf = (id: string) => (this.keypads.includes(id) ? this.inputs.value(id) : undefined);
      this.cache = { key, netlist: buildNetlist(this.circuit, new Set(pressed), keyOf) };
    }
    return this.cache.netlist;
  }

  private out(pin: string): PinOut {
    let p = this.pins.get(pin);
    if (!p) {
      p = { mode: 'input', level: 0 };
      this.pins.set(pin, p);
    }
    return p;
  }

  setMode(pin: string, mode: PinMode, tUs: number): void {
    const p = this.out(pin);
    p.mode = mode;
    this.trace?.({ t: tUs, pin, kind: 'mode', mode });
    if (mode !== 'output') {
      p.pwm = undefined;
      p.tone = undefined;
    }
    this.changed(tUs);
  }

  write(pin: string, level: 0 | 1, tUs: number): void {
    const p = this.out(pin);
    if (p.mode !== 'output') {
      // Seperti AVR/ESP32: menulis HIGH ke pin input menyalakan pull-up.
      p.mode = level ? 'pullup' : 'input';
    }
    p.pwm = undefined;
    p.level = level;
    if (this.lastRecorded.get(pin) !== level) this.trace?.({ t: tUs, pin, kind: 'level', level });
    this.record(pin, level, tUs);
    this.changed(tUs);
  }

  setPwm(pin: string, freq: number, duty: number, tUs: number): void {
    const p = this.out(pin);
    p.mode = 'output';
    p.pwm = freq > 0 ? { freq, duty: Math.max(0, Math.min(1, duty)) } : undefined;
    this.trace?.({ t: tUs, pin, kind: 'pwm', freq: p.pwm?.freq ?? 0, duty: p.pwm?.duty ?? 0 });
    p.level = p.pwm && p.pwm.duty > 0 ? 1 : 0;
    this.record(pin, p.level, tUs);
    this.changed(tUs);
  }

  setTone(pin: string, freq: number, tUs: number): void {
    const p = this.out(pin);
    p.mode = 'output';
    p.tone = freq > 0 ? freq : undefined;
    p.level = freq > 0 ? 1 : 0;
    this.trace?.({ t: tUs, pin, kind: 'tone', freq: Math.max(0, freq) });
    this.record(pin, p.level, tUs);
    this.changed(tUs);
  }

  private readonly lastRecorded = new Map<string, 0 | 1>();

  private record(pin: string, level: 0 | 1, t: number): void {
    if (this.lastRecorded.get(pin) === level) return;
    this.lastRecorded.set(pin, level);
    this.history.push({ t, pin, level });
    if (this.history.length > HISTORY_LIMIT) this.history.splice(0, this.history.length - HISTORY_LIMIT);
  }

  /** Level keluaran pin board pada waktu t (dari riwayat), untuk tes golden. */
  levelAt(pin: string, tUs: number): 0 | 1 | undefined {
    let v: 0 | 1 | undefined;
    for (const h of this.history) if (h.pin === pin && h.t <= tUs) v = h.level;
    return v;
  }

  private changed(tUs: number): void {
    this.models.onChange(tUs);
  }

  /** Semua sumber level: keluaran board, pull-up, catu daya, dan keluaran komponen pada waktu t. */
  drivers(tUs: number): Driver[] {
    const n = this.netlist();
    const base = this.baseDrivers(n);
    let baseLevels: Map<number, NetLevel> | undefined;
    const rails = () => (baseLevels ??= resolveLevels(n, base));
    return [...base, ...this.models.drivers(tUs, n, rails)];
  }

  /** Keluaran board, pull-up, dan catu daya (tanpa keluaran komponen). */
  private baseDrivers(n: Netlist): Driver[] {
    const ds: Driver[] = [];
    for (const [pin, p] of this.pins) {
      const net = n.netOf(this.ref(pin));
      if (p.mode === 'output') ds.push({ net, level: p.level, kind: 'signal', source: `${this.boardId}.${pin}` });
      else if (p.mode === 'pullup') ds.push({ net, level: 1, kind: 'rail', cost: 1, source: `${this.boardId}.${pin}` });
      else if (p.mode === 'pulldown') ds.push({ net, level: 0, kind: 'rail', cost: 1, source: `${this.boardId}.${pin}` });
    }
    for (const part of this.circuit.parts) {
      const def = getPart(part.type);
      if (part.id === this.boardId && POWERED_BOARDS.includes(part.type)) {
        // Pin 5V/3V3 board hanya menjadi sumber bila board sendiri mendapat daya.
        const on = this.boardPowered();
        for (const pin of def.pins) {
          if (pin.kind === 'power' && on) ds.push({ net: n.netOf({ part: part.id, pin: pin.id }), level: 1, kind: 'rail', source: `${part.id}.${pin.id}` });
          if (pin.kind === 'ground') ds.push({ net: n.netOf({ part: part.id, pin: pin.id }), level: 0, kind: 'rail', source: `${part.id}.${pin.id}` });
        }
      }
      const supply = SUPPLIES[part.type];
      if (supply) {
        for (const pin of supply.high) ds.push({ net: n.netOf({ part: part.id, pin }), level: 1, kind: 'rail', source: `${part.id}.${pin}` });
        for (const pin of supply.low) ds.push({ net: n.netOf({ part: part.id, pin }), level: 0, kind: 'rail', source: `${part.id}.${pin}` });
      }
    }
    for (const id of regulatedL298n(this.circuit, n)) ds.push({ net: n.netOf({ part: id, pin: '5V' }), level: 1, kind: 'rail', source: `${id}.5V` });
    return ds;
  }

  levels(tUs: number): Map<number, NetLevel> {
    return resolveLevels(this.netlist(), this.drivers(tUs));
  }

  /** Level net sebuah pin board; null = mengambang. */
  level(pin: string, tUs = Number.POSITIVE_INFINITY): 0 | 1 | null {
    const t = Number.isFinite(tUs) ? tUs : this.models.lastT;
    return this.levels(t).get(this.netlist().netOf(this.ref(pin)))?.level ?? null;
  }

  /** Nilai digitalRead: net mengambang terbaca 0. */
  read(pin: string, tUs: number): 0 | 1 {
    return this.level(pin, tUs) ?? 0;
  }

  /** Tegangan (V) yang dihasilkan driver sebuah net. */
  driverVolts(d: NetLevel): number {
    if (d.level === 0) return 0;
    const [part, pin] = (d.driver.source ?? '').split('.');
    const placed = this.circuit.parts.find((p) => p.id === part);
    if (!placed) return this.logicVolts;
    if (part === this.boardId && d.driver.kind === 'signal') return this.logicVolts;
    if (placed.type === 'battery-2x18650') return 7.4;
    const v = VOLTS[findPin(getPart(placed.type), pin).voltage];
    return v || this.logicVolts;
  }

  /** Tegangan analog di pin board (untuk analogRead). */
  volts(pin: string, tUs: number): number {
    const fromModel = this.models.analogAt(this.netlist().netOf(this.ref(pin)), tUs);
    if (fromModel !== undefined) return fromModel;
    const lv = this.levels(tUs).get(this.netlist().netOf(this.ref(pin)));
    return lv ? this.driverVolts(lv) : 0;
  }

  /** pulseIn: lebar pulsa (µs) dan lama menunggu (µs). */
  pulseIn(pin: string, level: 0 | 1, timeoutUs: number, tUs: number): { width: number; wait: number } {
    return this.models.pulseIn(this.netlist().netOf(this.ref(pin)), level, timeoutUs, tUs);
  }
}
