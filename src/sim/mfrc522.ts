// Pembaca RFID MFRC522 (modul RC522) di level register SPI, ditambah kartu MIFARE Classic tiruan
// (ISO 14443-3 tipe A: REQA/WUPA, antitabrakan, SELECT, HLTA). Memori blok kartu belum dimodelkan.

/** Isi VersionReg chip MFRC522 v2.0 (modul RC522 biru). */
export const RC522_VERSION = 0x92;

const R = {
  Command: 0x01,
  ComIEn: 0x02,
  DivIEn: 0x03,
  ComIrq: 0x04,
  DivIrq: 0x05,
  Error: 0x06,
  Status1: 0x07,
  Status2: 0x08,
  FIFOData: 0x09,
  FIFOLevel: 0x0a,
  Control: 0x0c,
  BitFraming: 0x0d,
  Coll: 0x0e,
  Mode: 0x11,
  TxMode: 0x12,
  RxMode: 0x13,
  TxControl: 0x14,
  TxASK: 0x15,
  CRCResultH: 0x21,
  CRCResultL: 0x22,
  Version: 0x37,
} as const;

const CMD = { Idle: 0x00, CalcCRC: 0x03, Transceive: 0x0c, MFAuthent: 0x0e, SoftReset: 0x0f } as const;
const IRQ = { Timer: 0x01, Idle: 0x10, Rx: 0x20 } as const;
const FIFO_SIZE = 64;

/** Nilai register setelah reset (datasheet MFRC522 tabel 20). */
const RESET: Partial<Record<number, number>> = {
  [R.Command]: 0x20,
  [R.ComIEn]: 0x80,
  [R.ComIrq]: 0x14,
  [R.Status1]: 0x21,
  [R.Control]: 0x10,
  [R.Coll]: 0x80,
  [R.Mode]: 0x3f,
  [R.TxControl]: 0x80,
  [R.CRCResultH]: 0xff,
  [R.CRCResultL]: 0xff,
  [R.Version]: RC522_VERSION,
};

/** CRC_A ISO 14443-3 (awal 0x6363), hasil [byte rendah, byte tinggi]. */
export function crcA(data: readonly number[]): [number, number] {
  let crc = 0x6363;
  for (const d of data) {
    let b = (d ^ crc) & 0xff;
    b = (b ^ (b << 4)) & 0xff;
    crc = ((crc >> 8) ^ (b << 8) ^ (b << 3) ^ (b >> 4)) & 0xffff;
  }
  return [crc & 0xff, crc >> 8];
}

type CardState = 'idle' | 'ready' | 'active' | 'halt';

interface Card {
  uid: number[];
  state: CardState;
}

const sameUid = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export class Mfrc522 {
  private regs = new Uint8Array(64);
  private fifo: number[] = [];
  private card?: Card;
  /** Alamat register transaksi SPI yang sedang berjalan; -1 = byte berikutnya adalah alamat. */
  private addr = -1;
  private reading = false;
  /** Kartu yang meminta perintah yang belum dimodelkan (mis. autentikasi blok). */
  unsupported?: string;

  constructor() {
    this.reset();
  }

  private reset(): void {
    this.regs.fill(0);
    for (const [k, v] of Object.entries(RESET)) this.regs[Number(k)] = v!;
    this.fifo = [];
  }

  /** Kartu di dekat antena (UID 4 byte), atau undefined bila diangkat. */
  setCard(uid: readonly number[] | undefined): void {
    if (!uid) this.card = undefined;
    else if (!this.card || !sameUid(this.card.uid, uid)) this.card = { uid: [...uid], state: 'idle' };
  }

  get cardUid(): readonly number[] | undefined {
    return this.card?.uid;
  }

  /** Kartu sudah dipilih (SELECT) oleh program: UID-nya berhasil dibaca. */
  get cardRead(): boolean {
    return this.card?.state === 'active' || this.card?.state === 'halt';
  }

  // ---- SPI: CS turun, byte alamat (bit 7 = baca, bit 6..1 = register), lalu data.
  select(): void {
    this.addr = -1;
  }

  deselect(): void {
    this.addr = -1;
  }

  transfer(b: number): number {
    if (this.addr < 0) {
      this.addr = (b >> 1) & 0x3f;
      this.reading = (b & 0x80) !== 0;
      return 0;
    }
    if (this.reading) {
      const out = this.readReg(this.addr);
      this.addr = (b >> 1) & 0x3f;
      return out;
    }
    this.writeReg(this.addr, b & 0xff);
    return 0;
  }

  readReg(reg: number): number {
    if (reg === R.FIFOData) return this.fifo.shift() ?? 0;
    if (reg === R.FIFOLevel) return this.fifo.length;
    return this.regs[reg];
  }

  writeReg(reg: number, v: number): void {
    switch (reg) {
      case R.FIFOData:
        if (this.fifo.length < FIFO_SIZE) this.fifo.push(v);
        return;
      case R.FIFOLevel:
        if (v & 0x80) this.fifo = [];
        return;
      case R.ComIrq:
      case R.DivIrq:
        // Bit 7 = Set1: 1 menyalakan, 0 mematikan bit yang ditandai.
        this.regs[reg] = v & 0x80 ? this.regs[reg] | (v & 0x7f) : this.regs[reg] & ~v & 0x7f;
        return;
      case R.Command:
        this.command(v & 0x0f, v & 0x30);
        return;
      case R.BitFraming:
        this.regs[reg] = v;
        if (v & 0x80 && (this.regs[R.Command] & 0x0f) === CMD.Transceive) this.startSend();
        return;
      case R.Version:
        return;
      default:
        this.regs[reg] = v;
    }
  }

  private command(cmd: number, flags: number): void {
    if (cmd === CMD.SoftReset) {
      this.reset();
      return;
    }
    this.regs[R.Command] = flags | cmd;
    if (cmd === CMD.CalcCRC) {
      const [lo, hi] = crcA(this.fifo);
      this.fifo = [];
      this.regs[R.CRCResultL] = lo;
      this.regs[R.CRCResultH] = hi;
      this.regs[R.DivIrq] |= 0x04;
    } else if (cmd === CMD.MFAuthent) {
      this.unsupported = 'Autentikasi dan baca/tulis blok kartu MIFARE belum didukung simulator. Yang bisa dibaca: UID kartu.';
      this.regs[R.ComIrq] |= IRQ.Timer;
    }
  }

  /** StartSend: isi FIFO dikirim ke kartu, jawaban (bila ada) masuk FIFO. */
  private startSend(): void {
    const frame = this.fifo;
    const lastBits = this.regs[R.BitFraming] & 0x07;
    this.fifo = [];
    this.regs[R.Error] = 0;
    this.regs[R.Control] &= ~0x07;
    this.regs[R.Coll] = 0x80 | 0x20;
    const answer = this.antennaOn ? this.answer(frame, lastBits) : undefined;
    if (answer) {
      this.fifo = answer;
      this.regs[R.ComIrq] |= IRQ.Rx | IRQ.Idle;
    } else {
      this.regs[R.ComIrq] |= IRQ.Timer;
    }
  }

  private get antennaOn(): boolean {
    return (this.regs[R.TxControl] & 0x03) !== 0;
  }

  /** Jawaban kartu tiruan untuk satu bingkai; undefined = kartu diam. */
  private answer(frame: readonly number[], lastBits: number): number[] | undefined {
    const c = this.card;
    if (!c || frame.length === 0) return undefined;
    const [cmd] = frame;
    const shortFrame = frame.length === 1 && lastBits === 7;
    if (shortFrame && (cmd === 0x26 || cmd === 0x52)) {
      // REQA hanya membangunkan kartu IDLE; WUPA juga kartu yang di-HALT.
      if (c.state === 'idle' || (cmd === 0x52 && c.state === 'halt')) {
        c.state = 'ready';
        return [0x04, 0x00];
      }
      // Kartu READY/ACTIVE yang menerima REQA/WUPA kembali IDLE tanpa menjawab (ISO 14443-3).
      if (c.state !== 'halt') c.state = 'idle';
      return undefined;
    }
    const bcc = c.uid.reduce((a, b) => a ^ b, 0);
    if (cmd === 0x93 && frame[1] === 0x20 && c.state === 'ready') return [...c.uid, bcc];
    if (cmd === 0x93 && frame[1] === 0x70 && frame.length === 9 && c.state === 'ready') {
      const okUid = sameUid(frame.slice(2, 6), c.uid) && frame[6] === bcc;
      const okCrc = sameUid(frame.slice(7, 9), crcA(frame.slice(0, 7)));
      if (!okUid || !okCrc) return undefined;
      c.state = 'active';
      return [0x08, ...crcA([0x08])];
    }
    if (cmd === 0x50 && c.state === 'active') {
      c.state = 'halt';
      return undefined;
    }
    // Perintah lain (mis. baca blok 0x30) butuh autentikasi: kartu kembali IDLE tanpa menjawab.
    if (c.state !== 'halt') c.state = 'idle';
    return undefined;
  }
}
