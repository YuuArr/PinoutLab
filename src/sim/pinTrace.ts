import type { PinRef } from '../circuit/types';
import { getPart } from '../parts/registry';
import type { PinMode, SimBus } from './bus';

/** Satu perubahan pin board yang dicatat untuk log aktivitas di Serial Monitor. */
export type TraceEvent =
  | { t: number; pin: string; kind: 'level'; level: 0 | 1 }
  | { t: number; pin: string; kind: 'mode'; mode: PinMode }
  | { t: number; pin: string; kind: 'pwm'; freq: number; duty: number }
  | { t: number; pin: string; kind: 'tone'; freq: number };

/** Nama pin dan komponen yang tersambung ke pin itu (bila ada). */
export type PinLabel = (pin: string) => { name: string; to?: string };

/** Jeda rata-rata di bawah ini (µs) berarti pin berganti terlalu cepat untuk dicatat satu per satu. */
const FAST_INTERVAL_US = 20_000;
/** Pin cepat yang diam selama ini (µs) dilaporkan berhenti. */
const QUIET_US = 200_000;
/** Jumlah waktu perubahan terakhir per pin yang dipakai menaksir frekuensi. */
const WINDOW = 64;
/** Frekuensi baru dilaporkan ulang bila berubah lebih dari 25 %. */
const FREQ_CHANGE = 0.25;
export const MAX_TRACE_LINES = 30;

const MODE_NAME: Record<PinMode, string> = { output: 'OUTPUT', input: 'INPUT', pullup: 'INPUT_PULLUP', pulldown: 'INPUT_PULLDOWN' };

interface PinTrack {
  times: number[];
  level: 0 | 1;
  fast: boolean;
  reported: number;
  pwm?: string;
  tone?: number;
  mode?: PinMode;
}

const hz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(1)} kHz` : `${Math.round(f)} Hz`);
const stamp = (t: number) => `[${(Math.floor(t / 1000) / 1000).toFixed(3)} s]`;

/** Mengubah perubahan pin menjadi baris log yang mudah dibaca, dengan pembatas supaya tidak membanjir. */
/** Baris log beserta urutan kejadiannya, untuk disisipkan di antara keluaran Serial. */
export interface TraceLine {
  seq: number;
  text: string;
}

export class PinTracer {
  private queue: { e: TraceEvent; seq: number }[] = [];
  private readonly pins = new Map<string, PinTrack>();

  constructor(private readonly label: PinLabel) {}

  /** `seq`: nomor urut kejadian; baris log mewarisinya supaya bisa diurutkan dengan keluaran lain. */
  observe(e: TraceEvent, seq = 0): void {
    this.queue.push({ e, seq });
    if (e.kind !== 'level') return;
    const p = this.track(e.pin);
    p.times.push(e.t);
    if (p.times.length > WINDOW) p.times.shift();
    p.level = e.level;
  }

  /** Baris log sejak flush sebelumnya. */
  flush(nowUs: number): string[] {
    return this.flushTagged(nowUs).map((l) => l.text);
  }

  flushTagged(nowUs: number): TraceLine[] {
    const events = this.queue;
    this.queue = [];
    const lines: TraceLine[] = [];
    const fastNow = new Set<string>();
    for (const { e, seq } of events) {
      const text = e.kind === 'level' ? this.levelLine(e, fastNow) : this.otherLine(e);
      if (text) lines.push({ seq, text });
    }
    for (const [pin, p] of this.pins) {
      const last = p.times[p.times.length - 1];
      if (!p.fast || fastNow.has(pin) || last === undefined || nowUs - last <= QUIET_US) continue;
      p.fast = false;
      p.times = [];
      // Terjadi sebelum semua kejadian yang masih antre: taruh paling depan.
      lines.unshift({ seq: -1, text: `${stamp(last)} ${this.label(pin).name} berhenti di ${p.level ? 'HIGH' : 'LOW'}` });
    }
    if (lines.length <= MAX_TRACE_LINES) return lines;
    const kept = lines.slice(0, MAX_TRACE_LINES);
    return [...kept, { seq: kept[kept.length - 1].seq, text: `… ${lines.length - MAX_TRACE_LINES} baris log pin dilewati` }];
  }

  private track(pin: string): PinTrack {
    let p = this.pins.get(pin);
    if (!p) {
      p = { times: [], level: 0, fast: false, reported: 0 };
      this.pins.set(pin, p);
    }
    return p;
  }

  private target(pin: string): string {
    const to = this.label(pin).to;
    return to ? ` · ke ${to}` : '';
  }

  private levelLine(e: Extract<TraceEvent, { kind: 'level' }>, fastNow: Set<string>): string | undefined {
    const p = this.track(e.pin);
    const k = p.times.length;
    const avg = k >= 3 ? (p.times[k - 1] - p.times[0]) / (k - 1) : Infinity;
    if (avg < FAST_INTERVAL_US) {
      if (fastNow.has(e.pin)) return undefined;
      fastNow.add(e.pin);
      const freq = 1e6 / (2 * avg);
      const repeat = p.fast && Math.abs(freq - p.reported) <= p.reported * FREQ_CHANGE;
      p.fast = true;
      if (repeat) return undefined;
      p.reported = freq;
      return `${stamp(e.t)} ${this.label(e.pin).name} berganti cepat ± ${hz(freq)} (nada, PWM, atau komunikasi data)${this.target(e.pin)}`;
    }
    p.fast = false;
    return `${stamp(e.t)} ${this.label(e.pin).name} → ${e.level ? 'HIGH' : 'LOW'}${this.target(e.pin)}`;
  }

  private otherLine(e: Exclude<TraceEvent, { kind: 'level' }>): string | undefined {
    const p = this.track(e.pin);
    const name = this.label(e.pin).name;
    if (e.kind === 'mode') {
      if (p.mode === e.mode) return undefined;
      p.mode = e.mode;
      return `${stamp(e.t)} ${name} dijadikan ${MODE_NAME[e.mode]}${this.target(e.pin)}`;
    }
    if (e.kind === 'pwm') {
      const text = e.freq > 0 ? `PWM ${Math.round(e.freq)} Hz, duty ${Math.round(e.duty * 100)}%` : 'PWM mati';
      if (p.pwm === text) return undefined;
      p.pwm = text;
      return `${stamp(e.t)} ${name} ${text}${this.target(e.pin)}`;
    }
    if (p.tone === e.freq) return undefined;
    p.tone = e.freq;
    return `${stamp(e.t)} ${name} ${e.freq > 0 ? `nada ${Math.round(e.freq)} Hz` : 'nada berhenti'}${this.target(e.pin)}`;
  }
}

/** Part yang hanya menyalurkan sinyal/daya: tidak disebut sebagai tujuan pin. */
const PASSTHROUGH = new Set(['power-rail', 'usb-power', 'power-5v', 'battery-2x18650']);

/** Nama pin board dan komponen yang disambungnya (menembus satu resistor seri). */
export function pinLabeler(bus: SimBus): PinLabel {
  const board = bus.circuit.parts.find((p) => p.id === bus.boardId);
  const def = board ? getPart(board.type) : undefined;
  const cache = new Map<string, { name: string; to?: string }>();
  const typeOf = (id: string) => bus.circuit.parts.find((p) => p.id === id)?.type;
  const describe = (r: PinRef) => {
    const type = typeOf(r.part);
    return type ? `${getPart(type).name} (${r.part})` : r.part;
  };
  const targets = (pin: string): string[] => {
    const n = bus.netlist();
    let net: number;
    try {
      net = n.netOf(bus.ref(pin));
    } catch {
      return [];
    }
    const members = n.nets[net].filter((r) => r.part !== bus.boardId && !PASSTHROUGH.has(typeOf(r.part) ?? ''));
    const out: string[] = [];
    for (const r of members) {
      if (typeOf(r.part) !== 'resistor') {
        out.push(describe(r));
        continue;
      }
      const other = n.netOf({ part: r.part, pin: r.pin === '1' ? '2' : '1' });
      const beyond = n.nets[other].filter((m) => m.part !== r.part && m.part !== bus.boardId && !PASSTHROUGH.has(typeOf(m.part) ?? ''));
      out.push(...(beyond.length ? beyond.map(describe) : [describe(r)]));
    }
    return [...new Set(out)];
  };
  return (pin) => {
    let v = cache.get(pin);
    if (!v) {
      // Uno: id pin (D8, A0) lebih dikenal daripada label cetaknya (8, ~9). Board lain: kata pertama label (D2, GPIO17, PD2).
      const label = def?.pins.find((p) => p.id === pin)?.label;
      const name = board?.type === 'arduino-uno-r3' || !label ? pin : label.split(' ')[0];
      const to = targets(pin);
      v = to.length ? { name, to: to.join(', ') } : { name };
      cache.set(pin, v);
    }
    return v;
  };
}
