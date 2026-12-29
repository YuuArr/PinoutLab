// Meniru preprocessor Arduino: tambahkan #include <Arduino.h> dan deklarasi fungsi
// sebelum definisi fungsi pertama, sambil menjaga nomor baris lewat #line.

const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'return', 'else', 'do', 'sizeof', 'catch']);
const SIGNATURE = /^\s*((?:const\s+|unsigned\s+|signed\s+|static\s+|inline\s+)*[A-Za-z_][\w:<>]*(?:\s*[*&]+)?)\s+([*&]*)([A-Za-z_]\w*)\s*\(([^()]*)\)\s*(\{.*)?$/;

/** Ganti isi komentar, string, dan raw string R"(...)" dengan spasi agar tidak dikira kode; panjang baris dipertahankan. */
function blank(source) {
  return source.replace(/\bR"([^()\\\s]{0,16})\([\s\S]*?\)\1"|\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, (m) => m.replace(/[^\n]/g, ' '));
}

export function findPrototypes(source) {
  const lines = blank(source).split('\n');
  const found = [];
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (depth === 0) {
      const m = SIGNATURE.exec(line);
      const nextOpens = !m?.[5] && /^\s*\{/.test(lines[i + 1] ?? '');
      if (m && !KEYWORDS.has(m[3]) && (m[5] || nextOpens)) {
        found.push({ line: i, decl: `${m[1]} ${m[2]}${m[3]}(${m[4].trim()});`.replace(/\s+/g, ' ').replace(' ;', ';') });
      }
    }
    for (const ch of line) {
      if (ch === '{') depth++;
      else if (ch === '}') depth = Math.max(0, depth - 1);
    }
  }
  return found;
}

export function addPrototypes(source, { include = '#include <Arduino.h>' } = {}) {
  const protos = findPrototypes(source);
  const lines = source.split('\n');
  const head = [include, '#line 1 "sketch.ino"'];
  if (!protos.length) return [...head, ...lines].join('\n');
  const at = protos[0].line;
  return [
    ...head,
    ...lines.slice(0, at),
    ...protos.map((p) => p.decl),
    `#line ${at + 1} "sketch.ino"`,
    ...lines.slice(at),
  ].join('\n');
}
