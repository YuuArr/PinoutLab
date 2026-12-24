import type { PartState } from '../art/types';
import type { Circuit, PlacedPart } from '../circuit/types';
import type { SimBus } from './bus';
import { getPart } from '../parts/registry';
import { CarSim, GRIP_CLOSED_DEG } from './car';
import { Devices } from './devices';
import type { Driver, NetLevel, Netlist } from './netlist';

/** Sensor menunggu ± 8 siklus 40 kHz sebelum ECHO naik. */
const ECHO_DELAY_US = 250;
/** Lebar pulsa per cm (pergi-pulang, kecepatan suara 343 m/s). */
const US_PER_CM = 58;
const MAX_RANGE_CM = 400;
/** Lebar ECHO bila tidak ada pantulan (datasheet: ± 38 ms). */
const NO_ECHO_US = 38_000;
const DEFAULT_DISTANCE_CM = 100;
const TRIG_MIN_US = 10;
/** Kunci status mobil di partStates. */
export const CAR_STATE_ID = '__car';

/** Servo SG90: 500–2400 µs → 0–180°. */
const SERVO_MIN_US = 500;
const SERVO_MAX_US = 2400;
const SERVO_ACCEPT_US: [number, number] = [400, 2600];

interface Servo {
  part: PlacedPart;
  angle: number;
  highSince?: number;
}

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
  private readonly servos: Servo[];
  readonly devices: Devices;
  /** Mobil robot di arena (bila rangkaian punya `car`). */
  readonly car?: CarSim;
  private readonly lineSensors: PlacedPart[];

  constructor(
    private readonly circuit: Circuit,
    private readonly bus: SimBus,
  ) {
    this.sonars = circuit.parts.filter((p) => p.type === 'hc-sr04').map((part) => ({ part }));
    this.servos = circuit.parts.filter((p) => p.type === 'sg90').map((part) => ({ part, angle: 90 }));
    this.devices = new Devices(circuit, bus);
    this.lineSensors = circuit.parts.filter((p) => p.type === 'line-sensor-5');
    if (circuit.car) this.car = new CarSim(circuit.car);
  }

  private net(n: Netlist, part: string, pin: string): number {
    return n.netOf({ part, pin });
  }

  private powered(levels: Map<number, { level: 0 | 1 }>, n: Netlist, part: string, vcc: string, gnd: string): boolean {
    return levels.get(this.net(n, part, vcc))?.level === 1 && levels.get(this.net(n, part, gnd))?.level === 0;
  }

  onChange(tUs: number): void {
    this.lastT = Math.max(this.lastT, tUs);
    if (!this.sonars.length && !this.servos.length && !this.devices.active && !this.car) return;
    this.car?.advance(tUs);
    const n = this.bus.netlist();
    const levels = this.bus.levels(tUs);
    if (this.car) this.driveCar(n, levels);
    this.devices.onChange(tUs, n, levels);
    for (const sv of this.servos) {
      const sig = levels.get(this.net(n, sv.part.id, 'SIG'))?.level;
      if (sig === 1 && sv.highSince === undefined) sv.highSince = tUs;
      if (sig !== 1 && sv.highSince !== undefined) {
        const width = tUs - sv.highSince;
        sv.highSince = undefined;
        if (width >= SERVO_ACCEPT_US[0] && width <= SERVO_ACCEPT_US[1] && this.powered(levels, n, sv.part.id, '5V', 'GND')) {
          sv.angle = pulseToAngle(width);
        }
      }
    }
    for (const s of this.sonars) {
      const trig = levels.get(this.net(n, s.part.id, 'TRIG'))?.level;
      if (trig === 1 && s.trigHighSince === undefined) s.trigHighSince = tUs;
      if (trig !== 1 && s.trigHighSince !== undefined) {
        const long = tUs - s.trigHighSince >= TRIG_MIN_US;
        s.trigHighSince = undefined;
        if (long && this.powered(levels, n, s.part.id, 'VCC', 'GND')) {
          const cm = this.sonarDistance(s.part.id);
          s.echoStart = tUs + ECHO_DELAY_US;
          s.echoEnd = s.echoStart + (cm > 0 && cm <= MAX_RANGE_CM ? cm * US_PER_CM : NO_ECHO_US);
        }
      }
    }
  }

  /** Jarak benda di depan HC-SR04: dari arena mobil, atau dari slider. */
  private sonarDistance(id: string): number {
    if (this.car && this.car.config.sonar === id) {
      const servo = this.car.config.servo ? this.servos.find((x) => x.part.id === this.car!.config.servo) : undefined;
      return this.car.sonarCm(servo?.angle ?? 90);
    }
    const fixed = this.car?.config.sonars?.find((x) => x.id === id);
    if (this.car && fixed) return this.car.sonarAt(fixed.deg);
    return this.bus.inputs.value(id) ?? DEFAULT_DISTANCE_CM;
  }

  /** Kecepatan motor kiri/kanan mobil dari keluaran L298N saat ini. */
  private driveCar(n: Netlist, levels: Map<number, NetLevel>): void {
    const car = this.car!;
    const motors = this.motorDrive(n, (part, pin) => levels.get(this.net(n, part, pin)), this.boardGround(n));
    // Motor kanan dipasang mencerminkan motor kiri: putaran positif motor kanan memundurkan rodanya.
    car.setDrive(motors.get(car.config.left) ?? 0, -(motors.get(car.config.right) ?? 0));
  }

  private boardGround(n: Netlist): Set<number> {
    return new Set(
      this.circuit.parts
        .filter((p) => p.id === this.bus.boardId)
        .flatMap((p) => getPart(p.type).pins.filter((pin) => pin.kind === 'ground').map((pin) => this.net(n, p.id, pin.id))),
    );
  }

  /** Sensor garis bertenaga: VCC tinggi dan GND rendah. */
  private lineBits(part: PlacedPart, n: Netlist, levels: Map<number, NetLevel>): boolean[] | undefined {
    const powered = levels.get(this.net(n, part.id, 'VCC'))?.level === 1 && levels.get(this.net(n, part.id, 'GND'))?.level === 0;
    if (!powered) return undefined;
    return this.car?.config.line === part.id ? this.car.lineBits() : [false, false, false, false, false];
  }

  /** Waktu perubahan keluaran komponen berikutnya setelah t (tepi ECHO), untuk mesin AVR. */
  nextTransition(tUs: number): number | undefined {
    let next: number | undefined;
    for (const s of this.sonars) {
      for (const at of [s.echoStart, s.echoEnd]) if (at !== undefined && at > tUs && (next === undefined || at < next)) next = at;
    }
    const dev = this.devices.nextTransition(tUs);
    if (dev !== undefined && (next === undefined || dev < next)) next = dev;
    return next;
  }

  /** Keluaran komponen sebagai driver: ECHO HC-SR04. */
  drivers(tUs: number, n: Netlist, rails: () => Map<number, NetLevel>): Driver[] {
    const sonars: Driver[] = this.sonars.map((s) => ({
      net: this.net(n, s.part.id, 'ECHO'),
      level: s.echoStart !== undefined && s.echoEnd !== undefined && tUs >= s.echoStart && tUs < s.echoEnd ? 1 : 0,
      kind: 'signal' as const,
      source: `${s.part.id}.ECHO`,
    }));
    this.car?.advance(tUs);
    const lines: Driver[] = this.lineSensors.flatMap((part) => {
      const bits = this.lineBits(part, n, rails());
      if (!bits) return [];
      return bits.map((on, i) => ({ net: this.net(n, part.id, `S${i + 1}`), level: on ? (1 as const) : (0 as const), kind: 'signal' as const, source: `${part.id}.S${i + 1}` }));
    });
    return [...sonars, ...lines, ...this.devices.drivers(tUs, n, rails)];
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
    const fromDevice = this.devices.analogAt(net, tUs);
    if (fromDevice !== undefined) return fromDevice;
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

  /** PWM dari pin board yang menjadi driver sebuah net. */
  private pwmOf(lv: NetLevel | undefined): { freq: number; duty: number } | undefined {
    const [part, pin] = (lv?.driver.source ?? '').split('.');
    if (part !== this.bus.boardId || lv?.driver.kind !== 'signal') return undefined;
    return this.bus.pins.get(pin)?.pwm;
  }

  /** Ada yang bergerak sendiri tanpa perubahan pin (mobil di arena): status perlu dikirim setiap frame. */
  get animating(): boolean {
    return this.car?.moving() ?? false;
  }

  partStates(tUs: number): Record<string, PartState> {
    const n = this.bus.netlist();
    const levels = this.bus.levels(tUs);
    const lv = (part: string, pin: string) => levels.get(this.net(n, part, pin));
    const motors = this.motorDrive(n, lv, this.boardGround(n));
    const out: Record<string, PartState> = {};
    if (this.car) {
      const grip = this.car.config.gripper ? this.servos.find((x) => x.part.id === this.car!.config.gripper) : undefined;
      if (grip) this.car.setGrip(grip.angle < GRIP_CLOSED_DEG);
      this.car.advance(tUs);
      out[CAR_STATE_ID] = this.car.state();
    }
    for (const part of this.circuit.parts) {
      const id = part.id;
      switch (part.type) {
        case 'esp32-devkit-v1':
          out[id] = { led: this.bus.pins.get('R-D2')?.mode === 'output' && this.bus.pins.get('R-D2')?.level === 1 };
          break;
        case 'arduino-uno-r3':
          out[id] = { led: this.bus.pins.get('D13')?.mode === 'output' && this.bus.pins.get('D13')?.level === 1 };
          break;
        case 'led-5mm': {
          const a = lv(id, 'A');
          const on = a?.level === 1 && lv(id, 'K')?.level === 0;
          out[id] = { on, brightness: on ? (this.pwmOf(a)?.duty ?? 1) : 0 };
          break;
        }
        case 'resistor':
          out[id] = { value: part.props?.value ?? '' };
          break;
        case 'button-6mm':
          out[id] = { pressed: this.bus.inputs.pressed().has(id) };
          break;
        case 'buzzer':
          out[id] = { on: lv(id, 'P')?.level === 1 && lv(id, 'N')?.level === 0 };
          break;
        case 'potentiometer':
          out[id] = { value: this.bus.inputs.value(id) ?? 0.5 };
          break;
        case 'hc-sr04':
          out[id] = { distanceCm: this.sonarDistance(id) };
          break;
        case 'line-sensor-5': {
          const bits = this.lineBits(part, n, levels);
          out[id] = { powered: !!bits, line: (bits ?? []).map((b) => (b ? '1' : '0')).join('').padEnd(5, '0') };
          break;
        }
        case 'sg90': {
          const sv = this.servos.find((x) => x.part.id === id)!;
          const powered = this.powered(levels, n, id, '5V', 'GND');
          const pwm = this.pwmOf(lv(id, 'SIG'));
          if (powered && pwm && pwm.freq >= 40 && pwm.freq <= 400) {
            const width = (pwm.duty * 1e6) / pwm.freq;
            if (width >= SERVO_ACCEPT_US[0] && width <= SERVO_ACCEPT_US[1]) sv.angle = pulseToAngle(width);
          }
          out[id] = { servoAngle: Math.round(sv.angle * 10) / 10, powered };
          break;
        }
        case 'l298n':
          out[id] = { powered: lv(id, '12V')?.level === 1 && lv(id, 'GND')?.level === 0 };
          break;
        case 'tt-motor':
          out[id] = { speed: motors.get(id) ?? 0 };
          break;
        default: {
          const st = this.devices.state(part, tUs, n, levels, (x) => this.pwmOf(x)?.duty ?? 1);
          if (st) out[id] = st;
          break;
        }
      }
    }
    return out;
  }

  /** Kecepatan motor (-1..1) yang digerakkan L298N, per id motor. */
  private motorDrive(n: Netlist, lv: (part: string, pin: string) => NetLevel | undefined, boardGround: Set<number>): Map<string, number> {
    const speeds = new Map<string, number>();
    for (const drv of this.circuit.parts.filter((p) => p.type === 'l298n')) {
      const id = drv.id;
      const powered = lv(id, '12V')?.level === 1 && lv(id, 'GND')?.level === 0;
      if (!powered || !boardGround.has(this.net(n, id, 'GND'))) continue;
      const channel = (a: string, b: string, en: string) => {
        const enNet = this.net(n, id, en);
        const enabled = n.nets[enNet].length > 1 ? (lv(id, en)?.level === 1 ? (this.pwmOf(lv(id, en))?.duty ?? 1) : 0) : 1;
        const ia = lv(id, a);
        const ib = lv(id, b);
        const strength = (x: NetLevel | undefined) => (x?.level === 1 ? (this.pwmOf(x)?.duty ?? 1) : 0);
        return (strength(ia) - strength(ib)) * enabled;
      };
      const outputs: [string, string, number][] = [
        ['OUT1', 'OUT2', channel('IN1', 'IN2', 'ENA')],
        ['OUT3', 'OUT4', channel('IN3', 'IN4', 'ENB')],
      ];
      for (const m of this.circuit.parts.filter((p) => p.type === 'tt-motor')) {
        const m1 = this.net(n, m.id, 'M1');
        const m2 = this.net(n, m.id, 'M2');
        for (const [o1, o2, speed] of outputs) {
          if (m1 === this.net(n, id, o1) && m2 === this.net(n, id, o2)) speeds.set(m.id, speed);
          if (m1 === this.net(n, id, o2) && m2 === this.net(n, id, o1)) speeds.set(m.id, -speed);
        }
      }
    }
    return speeds;
  }
}

function pulseToAngle(us: number): number {
  const a = ((us - SERVO_MIN_US) / (SERVO_MAX_US - SERVO_MIN_US)) * 180;
  return Math.max(0, Math.min(180, a));
}
