// Terjemahan error gcc/clang yang sering ditemui pemula.

const PATTERNS = [
  [/'([^']+)' was not declared in this scope(?:; did you mean '([^']+)'\?)?/, (m) => ({
    message: `"${m[1]}" belum dikenal di bagian ini.`,
    hint: m[2] ? `Mungkin maksudnya ${m[2]}? Perhatikan huruf besar-kecil.` : 'Periksa ejaan, huruf besar-kecil, dan apakah variabel/fungsi sudah dibuat sebelum dipakai.',
  })],
  [/use of undeclared identifier '([^']+)'(?:; did you mean '([^']+)'\?)?/, (m) => ({
    message: `"${m[1]}" belum dikenal di bagian ini.`,
    hint: m[2] ? `Mungkin maksudnya ${m[2]}? Perhatikan huruf besar-kecil.` : 'Periksa ejaan, atau fungsi ini tidak didukung simulator (lihat daftar dukungan).',
  })],
  [/expected ';'/, () => ({ message: 'Kurang titik koma (;) di akhir perintah.', hint: 'Lihat baris ini atau baris sebelumnya.' })],
  [/expected '\}'|expected '\)'|expected '\]'/, () => ({ message: 'Ada kurung yang belum ditutup.', hint: 'Hitung pasangan { } dan ( ) di sekitar baris ini.' })],
  [/no matching (?:member )?function for call to '([^']+)'|no matching function for call to '([^']+)'/, (m) => ({
    message: `Cara memanggil ${m[1] ?? m[2]} tidak cocok (jumlah atau jenis argumennya).`,
    hint: 'Periksa urutan dan jumlah nilai di dalam kurung.',
  })],
  [/fatal error: ([^:]+): No such file or directory|'([^']+)' file not found/, (m) => ({
    message: `Library ${m[1] ?? m[2]} tidak tersedia.`,
    hint: 'Hanya library di daftar dukungan simulator yang bisa dipakai.',
  })],
  [/undefined reference to `([^'(]+)/, (m) => ({
    message: `Fungsi ${m[1]} dipanggil tetapi isinya tidak ditemukan.`,
    hint: 'Pastikan fungsi itu ditulis di sketch, atau tidak didukung simulator.',
  })],
  [/undefined symbol: (\S+)/, (m) => ({
    message: `Fungsi ${m[1]} dipanggil tetapi isinya tidak ditemukan.`,
    hint: 'Pastikan fungsi itu ditulis di sketch, atau tidak didukung simulator.',
  })],
];

const LOCATED = /^(?:[^:\n]*sketch\.ino|[^:\n]*main\.c):(\d+):(?:\d+:)?\s*(?:fatal )?error:\s*(.*)$/;
const LINKER = /(undefined reference to `[^']+'|undefined symbol: \S+)/;

function translate(text) {
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(text);
    if (m) return fn(m);
  }
  return { message: text, hint: '' };
}

/** @returns {{line:number,message:string,hint:string}[]} */
export function translateErrors(stderr) {
  const out = [];
  const seen = new Set();
  for (const raw of stderr.split('\n')) {
    let line = 0;
    let text = '';
    const loc = LOCATED.exec(raw);
    if (loc) {
      line = Number(loc[1]);
      text = loc[2];
    } else {
      const link = LINKER.exec(raw);
      if (!link) continue;
      text = link[1];
    }
    const key = `${line}:${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ line, ...translate(text) });
  }
  return out;
}
