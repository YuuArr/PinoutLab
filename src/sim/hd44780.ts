/** Bit PCF8574 pada backpack LCD I2C umum: P0=RS, P1=RW, P2=E, P3=lampu latar, P4–P7=D4–D7. */
const RS = 0x01;
const EN = 0x04;
const BL = 0x08;
const DDRAM_SIZE = 0x80;
const LINE2 = 0x40;
const LINE_LEN = 0x28;
const COLS = 16;

/**
 * Pengendali LCD HD44780 dalam mode 4 bit, diberi makan byte dari PCF8574.
 * Satu nibble terkunci pada tepi turun E, seperti chip aslinya.
 */
export class Hd44780 {
  private readonly ddram = new Uint8Array(DDRAM_SIZE).fill(0x20);
  private readonly cgram = new Uint8Array(64);
  private addr = 0;
  private cgMode = false;
  private increment = true;
  private shiftDisplay = false;
  private shift = 0;
  private eightBit = true;
  private high: number | undefined;
  private lastPort = 0;
  displayOn = false;
  cursorOn = false;
  backlight = false;
  twoLines = false;

  /** Satu byte yang ditulis ke PCF8574. */
  port(value: number): void {
    this.backlight = (value & BL) !== 0;
    const fell = (this.lastPort & EN) !== 0 && (value & EN) === 0;
    // Data dikunci dari nilai saat E masih HIGH (tepat sebelum turun).
    if (fell) this.nibble(this.lastPort >> 4, (this.lastPort & RS) !== 0);
    this.lastPort = value;
  }

  private nibble(n: number, rs: boolean): void {
    if (this.eightBit) {
      // Sebelum mode 4 bit, hanya D4–D7 yang tersambung: anggap D0–D3 = 0.
      this.exec(n << 4, rs);
      return;
    }
    if (this.high === undefined) {
      this.high = n;
      return;
    }
    const byte = (this.high << 4) | n;
    this.high = undefined;
    this.exec(byte, rs);
  }

  private exec(b: number, rs: boolean): void {
    if (rs) {
      this.writeData(b);
      return;
    }
    if (b & 0x80) {
      this.cgMode = false;
      this.addr = b & 0x7f;
    } else if (b & 0x40) {
      this.cgMode = true;
      this.addr = b & 0x3f;
    } else if (b & 0x20) {
      this.eightBit = (b & 0x10) !== 0;
      this.twoLines = (b & 0x08) !== 0;
      this.high = undefined;
    } else if (b & 0x10) {
      const right = (b & 0x04) !== 0;
      if (b & 0x08) this.shift += right ? -1 : 1;
      else this.addr = this.wrap(this.addr + (right ? 1 : -1));
    } else if (b & 0x08) {
      this.displayOn = (b & 0x04) !== 0;
      this.cursorOn = (b & 0x02) !== 0;
    } else if (b & 0x04) {
      this.increment = (b & 0x02) !== 0;
      this.shiftDisplay = (b & 0x01) !== 0;
    } else if (b & 0x02) {
      this.addr = 0;
      this.shift = 0;
      this.cgMode = false;
    } else if (b & 0x01) {
      this.ddram.fill(0x20);
      this.addr = 0;
      this.shift = 0;
      this.increment = true;
      this.cgMode = false;
    }
  }

  private wrap(a: number): number {
    if (!this.twoLines) return ((a % 0x50) + 0x50) % 0x50;
    const line = a >= LINE2 ? LINE2 : 0;
    const off = (((a - line) % LINE_LEN) + LINE_LEN) % LINE_LEN;
    return line + off;
  }

  private writeData(b: number): void {
    if (this.cgMode) {
      this.cgram[this.addr & 0x3f] = b & 0x1f;
      this.addr = (this.addr + (this.increment ? 1 : -1)) & 0x3f;
      return;
    }
    this.ddram[this.addr] = b;
    const line = this.addr >= LINE2 ? LINE2 : 0;
    const off = this.addr - line;
    const next = this.increment ? off + 1 : off - 1;
    // Seperti HD44780 dua baris: alamat di akhir baris 1 lompat ke baris 2.
    if (this.twoLines && next >= LINE_LEN) this.addr = line === 0 ? LINE2 : 0;
    else if (this.twoLines && next < 0) this.addr = line === 0 ? LINE2 + LINE_LEN - 1 : LINE_LEN - 1;
    else this.addr = this.wrap(line + next);
    if (this.shiftDisplay) this.shift += this.increment ? 1 : -1;
  }

  /** Teks 16 karakter yang terlihat di baris 0 atau 1. Kode 0–7 = karakter kustom. */
  line(row: 0 | 1): string {
    if (row === 1 && !this.twoLines) return ' '.repeat(COLS);
    const base = row === 1 ? LINE2 : 0;
    let s = '';
    for (let i = 0; i < COLS; i++) {
      const off = (((i + this.shift) % LINE_LEN) + LINE_LEN) % LINE_LEN;
      const code = this.ddram[base + off];
      s += code < 8 ? String.fromCharCode(code) : code >= 0x20 && code < 0x7f ? String.fromCharCode(code) : code === 0xdf ? '°' : '?';
    }
    return s;
  }

  /** Pola 8 karakter kustom sebagai heksadesimal (2 digit per baris piksel). */
  cgramHex(): string {
    return Array.from(this.cgram, (b) => b.toString(16).padStart(2, '0')).join('');
  }
}
