import type { SimBus } from './bus';
import type { Clock } from './clock';
import type { SimEvent } from './protocol';

/** Status komponen dikirim paling sering sekali per frame (± 30 fps). */
export const FRAME_US = 33_000;
const SERIAL_FLUSH_BYTES = 4096;

/** Mengumpulkan keluaran mesin dan mengirimnya ke UI dengan laju terbatas. */
export class Emitter {
  private isDirty = true;
  private lastEmit = Number.NEGATIVE_INFINITY;
  private serialBuf = '';

  constructor(
    private readonly send: (e: SimEvent) => void,
    private readonly clock: Clock,
    private readonly bus: SimBus,
  ) {}

  dirty(): void {
    this.isDirty = true;
  }

  serial(text: string): void {
    this.serialBuf += text;
    if (this.serialBuf.length >= SERIAL_FLUSH_BYTES) this.flushSerial();
  }

  event(e: SimEvent): void {
    this.flushSerial();
    this.send(e);
  }

  private flushSerial(): void {
    if (!this.serialBuf) return;
    const text = this.serialBuf;
    this.serialBuf = '';
    this.send({ t: 'serial', text });
  }

  private emitState(): void {
    const t = this.clock.nowUs();
    this.isDirty = false;
    this.lastEmit = t;
    this.send({ t: 'state', ms: t / 1000, parts: this.bus.models.partStates(t) });
  }

  /** Kirim status bila sudah lewat satu frame. */
  maybeFlush(): void {
    if (this.clock.nowUs() - this.lastEmit < FRAME_US) return;
    this.flushSerial();
    if (this.needsFrame()) this.emitState();
  }

  flush(): void {
    this.flushSerial();
    if (this.needsFrame()) this.emitState();
  }

  /**
   * delay(): kirim status yang tertunda tepat setelah frame berikutnya, lalu tidur sisanya.
   * Selama ada yang bergerak sendiri (mobil), status dikirim setiap frame sepanjang jeda.
   */
  sleep(us: number): void {
    this.flushSerial();
    while (this.needsFrame()) {
      const wait = Math.max(0, this.lastEmit + FRAME_US - this.clock.nowUs());
      if (wait > us) break;
      this.clock.sleepUs(wait);
      this.emitState();
      us -= wait;
    }
    this.clock.sleepUs(us);
  }

  private needsFrame(): boolean {
    return this.isDirty || this.bus.models.animating;
  }
}
