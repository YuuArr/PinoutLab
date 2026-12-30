// SPI + MFRC522 untuk penerjemah. Urutan register sama dengan pustaka C++ di
// compiler/arduino-libs/Rangkai/MFRC522.cpp, jadi komponen virtual melihat lalu lintas SPI yang sama.
import type { CompileBoard } from '../boards';
import type { ClassDef, Compiler, Frame } from './compile';
import { PIN_MODES } from './hal';
import { arity, ce } from './libClasses';
import { BOOL, CSTR, I, VOID, type CType } from './types';

/** Batas tunggu MFRC522.cpp, dihitung dengan millis() seperti aslinya. */
const CRC_WAIT_MS = 89;
const TRANSCEIVE_WAIT_MS = 36;

type Hal = NonNullable<Compiler['rt']['hal']>;

const UID_BYTES = 10;
const HIGH = 1;
const LOW = 0;

interface Uid {
  size: number;
  uidByte: number[];
  sak: number;
}
interface RfidState {
  /** Nilai OUTPUT untuk pinMode di board ini. */
  output: number;
  cs: number;
  rst: number;
  uid: Uid;
}

// Register (alamat sudah digeser 1 bit seperti di pustaka).
const R = {
  Command: 0x01 << 1, ComIrq: 0x04 << 1, DivIrq: 0x05 << 1, Error: 0x06 << 1, Status2: 0x08 << 1, FIFOData: 0x09 << 1,
  FIFOLevel: 0x0a << 1, Control: 0x0c << 1, BitFraming: 0x0d << 1, Coll: 0x0e << 1, Mode: 0x11 << 1, TxMode: 0x12 << 1,
  RxMode: 0x13 << 1, TxControl: 0x14 << 1, TxASK: 0x15 << 1, CRCH: 0x21 << 1, CRCL: 0x22 << 1, ModWidth: 0x24 << 1,
  TMode: 0x2a << 1, TPrescaler: 0x2b << 1, TReloadH: 0x2c << 1, TReloadL: 0x2d << 1, Version: 0x37 << 1,
} as const;
const CMD = { Idle: 0x00, CalcCRC: 0x03, Transceive: 0x0c, SoftReset: 0x0f } as const;
const OK = 0;
const ERR = 1;
const TIMEOUT = 3;

const PICC_TYPES: Record<number, [number, string]> = {
  0x04: [0xff, 'SAK indicates UID is not complete.'],
  0x09: [3, 'MIFARE Mini, 320 bytes'],
  0x08: [4, 'MIFARE 1KB'],
  0x18: [5, 'MIFARE 4KB'],
  0x00: [6, 'MIFARE Ultralight or Ultralight C'],
};
const TYPE_NAMES: Record<number, string> = Object.fromEntries(Object.values(PICC_TYPES).map(([t, n]) => [t, n]));

class Driver {
  constructor(readonly hal: Hal, private readonly s: RfidState) {}

  write(reg: number, ...values: number[]): void {
    this.hal.digitalWrite(this.s.cs, LOW);
    this.hal.spiTransfer(reg);
    for (const v of values) this.hal.spiTransfer(v & 0xff);
    this.hal.digitalWrite(this.s.cs, HIGH);
  }

  read(reg: number): number {
    this.hal.digitalWrite(this.s.cs, LOW);
    this.hal.spiTransfer(0x80 | reg);
    const v = this.hal.spiTransfer(0);
    this.hal.digitalWrite(this.s.cs, HIGH);
    return v;
  }

  setMask(reg: number, mask: number): void {
    this.write(reg, this.read(reg) | mask);
  }

  clearMask(reg: number, mask: number): void {
    this.write(reg, this.read(reg) & ~mask);
  }

  init(): void {
    this.hal.pinMode(this.s.cs, this.s.output);
    this.hal.digitalWrite(this.s.cs, HIGH);
    if (this.s.rst >= 0) {
      this.hal.pinMode(this.s.rst, this.s.output);
      this.hal.digitalWrite(this.s.rst, LOW);
      this.hal.sleepUs(2);
      this.hal.digitalWrite(this.s.rst, HIGH);
      this.hal.sleepUs(50_000);
    } else {
      this.write(R.Command, CMD.SoftReset);
      this.hal.sleepUs(50_000);
    }
    this.write(R.TxMode, 0x00);
    this.write(R.RxMode, 0x00);
    this.write(R.ModWidth, 0x26);
    this.write(R.TMode, 0x80);
    this.write(R.TPrescaler, 0xa9);
    this.write(R.TReloadH, 0x03);
    this.write(R.TReloadL, 0xe8);
    this.write(R.TxASK, 0x40);
    this.write(R.Mode, 0x3d);
    this.antennaOn();
  }

  antennaOn(): void {
    const v = this.read(R.TxControl);
    if ((v & 0x03) !== 0x03) this.write(R.TxControl, v | 0x03);
  }

  private millis(): number {
    return Math.floor(this.hal.now() / 1000);
  }

  crc(data: number[]): number[] | undefined {
    this.write(R.Command, CMD.Idle);
    this.write(R.DivIrq, 0x04);
    this.write(R.FIFOLevel, 0x80);
    this.write(R.FIFOData, ...data);
    this.write(R.Command, CMD.CalcCRC);
    // Sama dengan MFRC522::PCD_CalculateCRC: tunggu paling lama 89 ms.
    const deadline = this.millis() + CRC_WAIT_MS;
    while (this.millis() < deadline) {
      if (this.read(R.DivIrq) & 0x04) {
        this.write(R.Command, CMD.Idle);
        return [this.read(R.CRCL), this.read(R.CRCH)];
      }
    }
    return undefined;
  }

  /** Kirim byte ke kartu; hasil = [status, data, bit sah terakhir]. */
  transceive(data: number[], bits = 0, maxBack = 0): [number, number[], number] {
    this.write(R.Command, CMD.Idle);
    this.write(R.ComIrq, 0x7f);
    this.write(R.FIFOLevel, 0x80);
    this.write(R.FIFOData, ...data);
    this.write(R.BitFraming, bits);
    this.write(R.Command, CMD.Transceive);
    this.setMask(R.BitFraming, 0x80);
    // Sama dengan MFRC522::PCD_CommunicateWithPICC: tunggu paling lama 36 ms.
    let done = false;
    const deadline = this.millis() + TRANSCEIVE_WAIT_MS;
    while (!done && this.millis() < deadline) {
      const n = this.read(R.ComIrq);
      if (n & 0x30) done = true;
      else if (n & 0x01) return [TIMEOUT, [], 0];
    }
    if (!done) return [TIMEOUT, [], 0];
    if (this.read(R.Error) & 0x13) return [ERR, [], 0];
    if (!maxBack) return [OK, [], 0];
    const n = this.read(R.FIFOLevel);
    if (n > maxBack) return [ERR, [], 0];
    const back = Array.from({ length: n }, () => this.read(R.FIFOData));
    return [OK, back, this.read(R.Control) & 0x07];
  }

  isNewCardPresent(): boolean {
    this.write(R.TxMode, 0x00);
    this.write(R.RxMode, 0x00);
    this.write(R.ModWidth, 0x26);
    this.clearMask(R.Coll, 0x80);
    const [st, atqa, valid] = this.transceive([0x26], 7, 2);
    return st === OK && atqa.length === 2 && valid === 0;
  }

  readCardSerial(): boolean {
    this.clearMask(R.Coll, 0x80);
    const [st, back] = this.transceive([0x93, 0x20], 0, 5);
    if (st !== OK || back.length !== 5 || (back[0] ^ back[1] ^ back[2] ^ back[3]) !== back[4]) return false;
    const frame = [0x93, 0x70, ...back];
    const crc = this.crc(frame);
    if (!crc) return false;
    const [st2, sak] = this.transceive([...frame, ...crc], 0, 3);
    if (st2 !== OK || sak.length !== 3) return false;
    const c2 = this.crc([sak[0]]);
    if (!c2 || c2[0] !== sak[1] || c2[1] !== sak[2]) return false;
    this.s.uid.uidByte.fill(0);
    back.slice(0, 4).forEach((b, i) => (this.s.uid.uidByte[i] = b));
    this.s.uid.size = 4;
    this.s.uid.sak = sak[0];
    return true;
  }

  haltA(): number {
    const crc = this.crc([0x50, 0x00]);
    if (!crc) return TIMEOUT;
    const [st] = this.transceive([0x50, 0x00, ...crc]);
    return st === TIMEOUT ? OK : st === OK ? ERR : st;
  }

  versionText(): string {
    const v = this.read(R.Version);
    const name: Record<number, string> = { 0x88: '(clone)', 0x90: 'v0.0', 0x91: 'v1.0', 0x92: 'v2.0', 0x12: 'counterfeit chip' };
    let out = `Firmware Version: 0x${v.toString(16).toUpperCase()} = ${name[v] ?? '(unknown)'}\r\n`;
    if (v === 0x00 || v === 0xff) out += 'WARNING: Communication failure, is the MFRC522 properly connected?\r\n';
    return out;
  }
}

const hex2 = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');

export function rfidUidClass(): ClassDef {
  return {
    fields: { size: I(8, true), uidByte: { k: 'array', of: I(8, true), n: UID_BYTES }, sak: I(8, true) },
    construct: () => () => blankUid(),
    methods: {},
  };
}

const blankUid = (): Uid => ({ size: 0, uidByte: Array<number>(UID_BYTES).fill(0), sak: 0 });

export function spiClass(): ClassDef {
  const noop = (_s: unknown, _a: unknown, line: number) => ce(VOID, () => undefined, line);
  return {
    construct: () => () => ({}),
    methods: {
      begin: noop,
      end: noop,
      beginTransaction: noop,
      endTransaction: noop,
      transfer: (_s, args, line, c) => {
        arity(c, 'transfer', args, 1, 1, line);
        const v = c.conv(args[0], I(8, true)) as (L: Frame) => number;
        const rt = c.rt;
        return ce(I(8, true), (L) => rt.hal!.spiTransfer(v(L)), line);
      },
    },
  };
}

export function mfrc522Class(board: CompileBoard): ClassDef {
  const defaultSs = board === 'esp32' ? 5 : 10;
  const m = (name: string, t: CType, f: (d: Driver, s: RfidState) => number | void) => (self: { ev: (L: Frame) => unknown }, args: unknown[], line: number, c: Compiler) => {
    arity(c, name, args as never[], 0, 0, line);
    const rt = c.rt;
    return ce(t, (L) => {
      const s = self.ev(L) as RfidState;
      return f(new Driver(rt.hal!, s), s) ?? 0;
    }, line);
  };
  return {
    fields: { uid: { k: 'obj', cls: 'MFRC522_Uid' } },
    construct: (args, line, c) => {
      arity(c, 'MFRC522', args, 0, 2, line);
      const vs = args.map((a) => c.conv(a, I(32)) as (L: Frame) => number);
      return (L) => {
        const v = vs.map((g) => g(L));
        const [cs, rst] = v.length === 2 ? v : v.length === 1 ? [defaultSs, v[0]] : [defaultSs, -1];
        return { output: PIN_MODES[board].OUTPUT, cs, rst: rst === 255 ? -1 : rst, uid: blankUid() } satisfies RfidState;
      };
    },
    methods: {
      PCD_Init: (self, args, line, c) => {
        arity(c, 'PCD_Init', args, 0, 2, line);
        const vs = args.map((a) => c.conv(a, I(32)) as (L: Frame) => number);
        const rt = c.rt;
        return ce(VOID, (L) => {
          const s = self.ev(L) as RfidState;
          const v = vs.map((g) => g(L));
          if (v.length === 2) [s.cs, s.rst] = v;
          else if (v.length === 1) s.rst = v[0];
          new Driver(rt.hal!, s).init();
        }, line);
      },
      PCD_AntennaOn: m('PCD_AntennaOn', VOID, (d) => d.antennaOn()),
      PCD_AntennaOff: m('PCD_AntennaOff', VOID, (d) => d.clearMask(R.TxControl, 0x03)),
      PCD_DumpVersionToSerial: m('PCD_DumpVersionToSerial', VOID, (d) => {
        const text = d.versionText();
        d.hal.write('serial', text);
      }),
      PCD_PerformSelfTest: m('PCD_PerformSelfTest', BOOL, (d) => ([0x88, 0x91, 0x92].includes(d.read(R.Version)) ? 1 : 0)),
      PICC_IsNewCardPresent: m('PICC_IsNewCardPresent', BOOL, (d) => (d.isNewCardPresent() ? 1 : 0)),
      PICC_ReadCardSerial: m('PICC_ReadCardSerial', BOOL, (d) => (d.readCardSerial() ? 1 : 0)),
      PICC_HaltA: m('PICC_HaltA', I(8, true), (d) => d.haltA()),
      PCD_StopCrypto1: m('PCD_StopCrypto1', VOID, (d) => d.clearMask(R.Status2, 0x08)),
      PICC_GetType: (_self, args, line, c) => {
        arity(c, 'PICC_GetType', args, 1, 1, line);
        const v = c.conv(args[0], I(8, true)) as (L: Frame) => number;
        return ce(I(8, true), (L) => PICC_TYPES[v(L) & 0x7f]?.[0] ?? 0, line);
      },
      PICC_GetTypeName: (_self, args, line, c) => {
        arity(c, 'PICC_GetTypeName', args, 1, 1, line);
        const v = c.conv(args[0], I(8, true)) as (L: Frame) => number;
        return ce(CSTR, (L) => TYPE_NAMES[v(L)] ?? 'Unknown type', line);
      },
      PICC_DumpDetailsToSerial: m('PICC_DumpDetailsToSerial', VOID, (d, s) => {
        const u = s.uid;
        const uid = u.uidByte.slice(0, u.size).map((b) => ` ${hex2(b)}`).join('');
        const name = TYPE_NAMES[PICC_TYPES[u.sak & 0x7f]?.[0] ?? 0] ?? 'Unknown type';
        d.hal.write('serial', `Card UID:${uid}\r\nCard SAK: ${hex2(u.sak)}\r\nPICC type: ${name}\r\n`);
      }),
    },
  };
}
