/**
 * DS18B20 di bus 1-Wire, dimodelkan per bit dari tepi sinyal board (untuk Uno/ATmega yang menjalankan
 * pustaka OneWire sungguhan). Board menarik jalur LOW; modul melepas atau menahannya LOW pada slot waktu.
 */

/** Suhu bawaan probe saat slider belum digeser. */
export const DS18B20_DEFAULT_C = 25;
/** Reset: board menahan LOW minimal 480 µs (toleransi 400 µs). */
const RESET_MIN_US = 400;
/** Pulsa kehadiran: mulai 30 µs setelah jalur dilepas, LOW selama 120 µs. */
const PRESENCE_DELAY_US = 30;
const PRESENCE_US = 120;
/** Slot tulis: LOW lebih lama dari ini = bit 0 (datasheet: modul mencuplik 15–60 µs setelah tepi turun). */
const WRITE_ZERO_MIN_US = 30;
/** Slot baca bit 0: modul menahan LOW sampai 45 µs setelah tepi turun. */
const READ_ZERO_HOLD_US = 45;
/** Lama konversi suhu per resolusi 9..12 bit (datasheet). */
const CONVERT_US = [93_750, 187_500, 375_000, 750_000];

/** CRC-8 Dallas/Maxim (polinom x⁸+x⁵+x⁴+1, LSB dulu). */
export function crc8(bytes: readonly number[]): number {
  let crc = 0;
  for (const b of bytes) {
    let x = b;
    for (let i = 0; i < 8; i++) {
      const mix = (crc ^ x) & 1;
      crc >>= 1;
      if (mix) crc ^= 0x8c;
      x >>= 1;
    }
  }
  return crc;
}

/** Alamat ROM 64 bit: kode keluarga 0x28, nomor seri dari id part, CRC. */
export function romFor(partId: string): number[] {
  let h = 2166136261;
  for (const c of partId) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const serial = [h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff, (h >> 24) & 0xff, 0x05, 0x00];
  const rom = [0x28, ...serial];
  return [...rom, crc8(rom)];
}

/** Isi register suhu (pecahan 1/16 °C, dibulatkan ke resolusi). */
export function tempRaw(tempC: number, resolution: number): number {
  const c = Math.max(-55, Math.min(125, tempC));
  const step = 1 << (12 - resolution);
  const raw = Math.round((c * 16) / step) * step;
  return raw & 0xffff;
}

const bitsOf = (bytes: readonly number[]) => bytes.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> i) & 1));

type Phase =
  | { kind: 'idle' }
  | { kind: 'rx'; bits: number[]; want: number; then: (bits: number[]) => void }
  | { kind: 'tx'; bits: number[]; then?: () => void }
  | { kind: 'search'; index: number; step: 0 | 1 | 2 }
  | { kind: 'busy' };

export class Ds18b20 {
  readonly rom: number[];
  private phase: Phase = { kind: 'idle' };
  private lowSince?: number;
  /** Tepi turun terakhir membuka slot baca (modul yang mengirim), bukan slot tulis. */
  private readSlot = false;
  /** Interval [mulai, selesai) saat modul menahan jalur LOW. */
  private holds: [number, number][] = [];
  /** Isi register suhu; 85 °C setelah catu menyala, seperti chip asli. */
  private raw = 0x0550;
  private th = 0x4b;
  private tl = 0x46;
  private config = 0x7f;
  private convertUntil = 0;

  constructor(
    partId: string,
    private readonly tempC: () => number,
  ) {
    this.rom = romFor(partId);
  }

  get resolution(): number {
    return 9 + ((this.config >> 5) & 3);
  }

  /** Dipanggil saat board mulai menahan jalur LOW. */
  fall(t: number): void {
    if (this.lowSince !== undefined) return;
    this.lowSince = t;
    this.holds = this.holds.filter(([, b]) => b > t);
    const p = this.phase;
    this.readSlot = p.kind === 'tx' || p.kind === 'busy' || (p.kind === 'search' && p.step < 2);
    if (p.kind === 'tx') {
      const bit = p.bits.shift();
      if (bit === 0) this.holds.push([t, t + READ_ZERO_HOLD_US]);
      if (p.bits.length === 0) {
        this.phase = { kind: 'idle' };
        p.then?.();
      }
    } else if (p.kind === 'search' && p.step < 2) {
      const bit = (this.rom[p.index >> 3] >> (p.index & 7)) & 1;
      const send = p.step === 0 ? bit : bit ^ 1;
      if (send === 0) this.holds.push([t, t + READ_ZERO_HOLD_US]);
      p.step = (p.step + 1) as 1 | 2;
    } else if (p.kind === 'busy') {
      // Slot baca selama konversi: 0 = masih sibuk.
      if (t < this.convertUntil) this.holds.push([t, t + READ_ZERO_HOLD_US]);
    }
  }

  /** Dipanggil saat board melepas jalur (atau mengeluarkan HIGH). */
  rise(t: number): void {
    if (this.lowSince === undefined) return;
    const width = t - this.lowSince;
    this.lowSince = undefined;
    if (width >= RESET_MIN_US) {
      this.readSlot = false;
      this.phase = { kind: 'rx', bits: [], want: 8, then: (b) => this.romCommand(b) };
      this.holds = [[t + PRESENCE_DELAY_US, t + PRESENCE_DELAY_US + PRESENCE_US]];
      return;
    }
    if (this.readSlot) {
      this.readSlot = false;
      return;
    }
    const bit = width >= WRITE_ZERO_MIN_US ? 0 : 1;
    const p = this.phase;
    if (p.kind === 'rx') {
      p.bits.push(bit);
      if (p.bits.length === p.want) {
        this.phase = { kind: 'idle' };
        p.then(p.bits);
      }
    } else if (p.kind === 'search' && p.step === 2) {
      const mine = (this.rom[p.index >> 3] >> (p.index & 7)) & 1;
      if (bit !== mine) this.phase = { kind: 'idle' };
      else if (p.index === 63) this.phase = { kind: 'rx', bits: [], want: 8, then: (b) => this.functionCommand(b) };
      else this.phase = { kind: 'search', index: p.index + 1, step: 0 };
    }
  }

  /** Modul sedang menahan jalur LOW pada waktu t. */
  holdsLow(t: number): boolean {
    return this.holds.some(([a, b]) => t >= a && t < b);
  }

  /** Waktu tepi keluaran berikutnya setelah t. */
  nextEdge(t: number): number | undefined {
    let next: number | undefined;
    for (const [a, b] of this.holds) for (const e of [a, b]) if (e > t && (next === undefined || e < next)) next = e;
    return next;
  }

  /** Suhu terakhir yang dikonversi (°C). */
  get lastTempC(): number {
    const v = this.raw & 0x8000 ? this.raw - 0x10000 : this.raw;
    return v / 16;
  }

  private byteOf(bits: number[]): number {
    return bits.reduce((acc, b, i) => acc | (b << i), 0);
  }

  private romCommand(bits: number[]): void {
    const cmd = this.byteOf(bits);
    const fn = () => (this.phase = { kind: 'rx', bits: [], want: 8, then: (b) => this.functionCommand(b) });
    if (cmd === 0xcc) fn();
    else if (cmd === 0x33) this.phase = { kind: 'tx', bits: bitsOf(this.rom), then: fn };
    else if (cmd === 0x55) {
      this.phase = {
        kind: 'rx',
        bits: [],
        want: 64,
        then: (b) => {
          const match = b.every((x, i) => x === ((this.rom[i >> 3] >> (i & 7)) & 1));
          if (match) fn();
        },
      };
    } else if (cmd === 0xf0) this.phase = { kind: 'search', index: 0, step: 0 };
  }

  private scratchpad(): number[] {
    const s = [this.raw & 0xff, this.raw >> 8, this.th, this.tl, this.config, 0xff, 0x0c, 0x10];
    return [...s, crc8(s)];
  }

  private functionCommand(bits: number[]): void {
    const cmd = this.byteOf(bits);
    if (cmd === 0x44) {
      this.raw = tempRaw(this.tempC(), this.resolution);
      this.convertUntil = (this.lowSince ?? 0) + CONVERT_US[this.resolution - 9];
      this.phase = { kind: 'busy' };
    } else if (cmd === 0xbe) this.phase = { kind: 'tx', bits: bitsOf(this.scratchpad()) };
    else if (cmd === 0x4e) {
      this.phase = {
        kind: 'rx',
        bits: [],
        want: 24,
        then: (b) => {
          this.th = this.byteOf(b.slice(0, 8));
          this.tl = this.byteOf(b.slice(8, 16));
          this.config = (this.byteOf(b.slice(16, 24)) & 0x60) | 0x1f;
        },
      };
    } else if (cmd === 0xb4) this.phase = { kind: 'tx', bits: [1] };
  }

  /** Konversi selesai seketika (pembacaan tingkat tinggi ESP32/Raspberry Pi/penerjemah). */
  readNow(): number {
    this.raw = tempRaw(this.tempC(), this.resolution);
    return this.lastTempC;
  }
}
