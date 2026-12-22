/** Waktu simulasi dalam mikrodetik sejak mesin mulai. */
export interface Clock {
  nowUs(): number;
  sleepUs(us: number): void;
  /** Dipanggil pada setiap panggilan ke host, agar loop yang menunggu millis() tetap maju di jam virtual. */
  tick(): void;
}

/** Jam untuk tes: tidur memajukan waktu seketika. */
export class VirtualClock implements Clock {
  private t = 0;
  nowUs(): number {
    return this.t;
  }
  sleepUs(us: number): void {
    if (us > 0) this.t += us;
  }
  tick(): void {
    this.t += 1;
  }
}

const BUSY_WAIT_BELOW_US = 2000;

/** Jam di Web Worker: waktu nyata, tidur memblokir dengan Atomics.wait (butuh SharedArrayBuffer). */
export class RealClock implements Clock {
  private readonly start = performance.now();
  constructor(private readonly waitCell: Int32Array) {}
  nowUs(): number {
    return (performance.now() - this.start) * 1000;
  }
  sleepUs(us: number): void {
    if (!(us > 0)) return;
    const until = this.nowUs() + us;
    if (us >= BUSY_WAIT_BELOW_US) Atomics.wait(this.waitCell, 0, 0, (us - BUSY_WAIT_BELOW_US / 2) / 1000);
    while (this.nowUs() < until) {
      // tunggu sisa waktu yang pendek secara aktif agar delayMicroseconds tetap tepat
    }
  }
  tick(): void {}
}
