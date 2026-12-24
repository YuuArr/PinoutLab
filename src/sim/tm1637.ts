/**
 * Pengendali TM1637 (modul 4 digit 7-segmen). Protokol dua kabel mirip I2C tanpa alamat:
 * START = DIO turun saat CLK HIGH, bit LSB dulu dikunci saat CLK naik, setelah 8 bit chip
 * menarik DIO LOW (ACK) dari tepi turun CLK ke-8 sampai tepi turun ke-9, STOP = DIO naik saat CLK HIGH.
 */
export class Tm1637 {
  /** Isi register tampilan (segmen a..g = bit 0..6, bit 7 digit kedua = titik dua). */
  readonly digits = new Uint8Array(6);
  on = false;
  brightness = 0;
  private clk = 1;
  private dio = 1;
  private active = false;
  private bits = 0;
  private byte = 0;
  private acking = false;
  private frame: number[] = [];
  private fixedAddr = false;
  private addr = 0;

  /** Level CLK dan DIO dari board (1 = dilepas, ditarik pull-up modul). */
  lines(clk: number, boardDio: number): void {
    const { clk: pc, dio: pd } = this;
    // Saat ACK chip sendiri menarik DIO LOW: board yang ikut menariknya bukan START.
    const dio = this.acking ? 0 : boardDio;
    this.clk = clk;
    this.dio = dio;
    if (pc === 1 && clk === 1 && pd !== dio) {
      if (dio === 0) this.begin();
      else this.end();
      return;
    }
    if (!this.active) return;
    if (pc === 0 && clk === 1 && this.bits < 8) {
      this.byte |= dio << this.bits;
      this.bits++;
    } else if (pc === 1 && clk === 0) {
      if (this.acking) {
        this.acking = false;
        this.frame.push(this.byte);
        this.bits = 0;
        this.byte = 0;
      } else if (this.bits === 8) this.acking = true;
    }
  }

  /** Chip sedang menarik DIO LOW (ACK). */
  get holdsDio(): boolean {
    return this.acking;
  }

  private begin(): void {
    this.active = true;
    this.bits = 0;
    this.byte = 0;
    this.acking = false;
    this.frame = [];
  }

  private end(): void {
    this.active = false;
    this.acking = false;
    const [cmd, ...data] = this.frame;
    if (cmd === undefined) return;
    if ((cmd & 0xc0) === 0x40) this.fixedAddr = (cmd & 0x04) !== 0;
    else if ((cmd & 0xc0) === 0xc0) {
      this.addr = cmd & 0x07;
      for (const b of data) {
        if (this.addr < this.digits.length) this.digits[this.addr] = b;
        if (!this.fixedAddr) this.addr++;
      }
    } else if ((cmd & 0xf0) === 0x80) {
      this.on = (cmd & 0x08) !== 0;
      this.brightness = cmd & 0x07;
    }
  }

  /** Empat digit pertama sebagai "xx,xx,xx,xx" hex untuk gambar. */
  text(): string {
    return Array.from(this.digits.subarray(0, 4), (b) => b.toString(16).padStart(2, '0')).join(',');
  }
}
