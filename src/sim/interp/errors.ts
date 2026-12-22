/** Kesalahan kode pengguna, ditemukan saat membaca kode (sebelum jalan). */
export class SourceError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly hint = '',
  ) {
    super(message);
  }
}

/** Kesalahan saat kode berjalan (mis. pembagian dengan nol). */
export class RunError extends Error {
  constructor(
    readonly reason: string,
    readonly line: number,
  ) {
    super(`Baris ${line}: ${reason}`);
  }
}

/** Dilempar saat batas waktu tes tercapai; bukan kesalahan. */
export class Halt extends Error {
  constructor() {
    super('halt');
  }
}
