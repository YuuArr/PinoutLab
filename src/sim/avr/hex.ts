/** Intel HEX → isi flash (byte). Hanya rekaman data (00), EOF (01) dan alamat segmen/linier (02/04). */
export function parseIntelHex(hex: string, size = 0x8000): Uint8Array {
  const flash = new Uint8Array(size);
  let base = 0;
  for (const raw of hex.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line[0] !== ':') throw new Error('Berkas HEX tidak valid.');
    const bytes = line.slice(1).match(/../g)!.map((b) => parseInt(b, 16));
    const [count, hi, lo, type] = bytes;
    const data = bytes.slice(4, 4 + count);
    if (type === 0) {
      const addr = base + ((hi << 8) | lo);
      if (addr + count > size) throw new Error('Program terlalu besar untuk flash 32 KB.');
      flash.set(data, addr);
    } else if (type === 1) break;
    else if (type === 2) base = ((data[0] << 8) | data[1]) << 4;
    else if (type === 4) base = ((data[0] << 8) | data[1]) << 16;
  }
  return flash;
}
