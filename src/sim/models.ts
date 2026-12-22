import type { PartState } from '../art/types';
import type { Circuit, PlacedPart } from '../circuit/types';
import type { SimBus } from './bus';
import type { Driver, Netlist } from './netlist';

/** Sensor menunggu ± 8 siklus 40 kHz sebelum ECHO naik. */
const ECHO_DELAY_US = 250;
/** Lebar pulsa per cm (pergi-pulang, kecepatan suara 343 m/s). */
const US_PER_CM = 58;
const MAX_RANGE_CM = 400;
/** Lebar ECHO bila tidak ada pantulan (datasheet: ± 38 ms). */
const NO_ECHO_US = 38_000;
const DEFAULT_DISTANCE_CM = 100;
const TRIG_MIN_US = 10;

interface Sonar {
  part: PlacedPart;
  trigHighSince?: number;
  echoStart?: number;
  echoEnd?: number;
}

/** Model perilaku komponen yang digerakkan bus sinyal. */
export class Models {
  lastT = 0;
  private readonly sonars: Sonar[];

  constructor(
    private readonly circuit: Circuit,
    private readonly bus: SimBus,
  ) {
    this.sonars = circuit.parts.filter((p) => p.type === 'hc-sr04').map((part) => ({ part }));
  }

  private net(n: Netlist, part: string, pin: string): number {
    return n.netOf({ part, pin });
  }

  private powered(levels: Map<number, { level: 0 | 1 }>, n: Netlist, part: string, vcc: string, gnd: string): boolean {
    return levels.get(this.net(n, part, vcc))?.level === 1 && levels.get(this.net(n, part, gnd))?.level === 0;
  }

  onChange(tUs: number): void {
    this.lastT = Math.max(this.lastT, tUs);
    if (!this.sonars.length) return;
    const n = this.bus.netlist();
    const levels = this.bus.levels(tUs);
    for (const s of this.sonars) {
      const trig = levels.get(this.net(n, s.part.id, 'TRIG'))?.level;
      if (trig === 1 && s.trigHighSince === undefined) s.trigHighSince = tUs;
      if (trig !== 1 && s.trigHighSince !== undefined) {
        const long = tUs - s.trigHighSince >= TRIG_MIN_US;
        s.trigHighSince = undefined;
        if (long && this.powered(levels, n, s.part.id, 'VCC', 'GND')) {
          const cm = this.bus.inputs.value(s.part.id) ?? DEFAULT_DISTANCE_CM;
          s.echoStart = tUs + ECHO_DELAY_US;
          s.echoEnd = s.echoStart + (cm > 0 && cm <= MAX_RANGE_CM ? cm * US_PER_CM : NO_ECHO_US);
        }
      }
    }
  }

  /** Keluaran komponen sebagai driver: ECHO HC-SR04. */
  drivers(tUs: number, n: Netlist): Driver[] {
    return this.sonars.map((s) => ({
      net: this.net(n, s.part.id, 'ECHO'),
      level: s.echoStart !== undefined && s.echoEnd !== undefined && tUs >= s.echoStart && tUs < s.echoEnd ? 1 : 0,
      kind: 'signal' as const,
      source: `${s.part.id}.ECHO`,
    }));
  }

  /** Net yang sama dengan, atau satu resistor dari, net tujuan. */
  private near(n: Netlist, a: number, b: number): boolean {
    return a === b || n.resistorEdges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  }

  pulseIn(net: number, level: 0 | 1, timeoutUs: number, tUs: number): { width: number; wait: number } {
    const none = { width: 0, wait: timeoutUs };
    const n = this.bus.netlist();
    const s = this.sonars.find((x) => this.near(n, this.net(n, x.part.id, 'ECHO'), net));
    if (!s || level !== 1 || s.echoStart === undefined || s.echoEnd === undefined || tUs > s.echoStart) return none;
    const waitStart = s.echoStart - tUs;
    const width = s.echoEnd - s.echoStart;
    s.echoStart = undefined;
    s.echoEnd = undefined;
    if (waitStart + width > timeoutUs) return none;
    return { width, wait: waitStart + width };
  }

  /** Tegangan wiper potensiometer bila net tersambung ke wiper. */
  analogAt(net: number, tUs: number): number | undefined {
    const n = this.bus.netlist();
    const pot = this.circuit.parts.find((p) => p.type === 'potentiometer' && this.net(n, p.id, 'W') === net);
    if (!pot) return undefined;
    const levels = this.bus.levels(tUs);
    const end = (pin: string) => {
      const lv = levels.get(this.net(n, pot.id, pin));
      return lv ? this.bus.driverVolts(lv) : 0;
    };
    const v = Math.max(0, Math.min(1, this.bus.inputs.value(pot.id) ?? 0.5));
    return end('1') + (end('3') - end('1')) * v;
  }

  partStates(_tUs: number): Record<string, PartState> {
    return {};
  }
}
