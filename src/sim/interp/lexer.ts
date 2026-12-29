// Pemindai dan preprocessor sederhana untuk kode Arduino/C.
import { SourceError } from './errors';

export type TokKind = 'num' | 'str' | 'char' | 'id' | 'op' | 'eof';

export interface Tok {
  k: TokKind;
  /** Teks asli (id/op) atau isi string. */
  v: string;
  /** Nilai numerik (num/char). */
  n?: number;
  isFloat?: boolean;
  unsigned?: boolean;
  long?: boolean;
  line: number;
}

export interface Lexed {
  toks: Tok[];
  includes: { name: string; line: number }[];
}

const OPS = [
  '<<=', '>>=', '...', '->', '::', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=',
  '+', '-', '*', '/', '%', '=', '<', '>', '!', '~', '&', '|', '^', '?', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}',
];

const ESC: Record<string, number> = { n: 10, t: 9, r: 13, '0': 0, '\\': 92, "'": 39, '"': 34, a: 7, b: 8, f: 12, v: 11 };

const isIdStart = (c: string) => /[A-Za-z_]/.test(c);
const isId = (c: string) => /[A-Za-z0-9_]/.test(c);

/** Penanda raw string di teks hasil stripComments: "\u0002<nomor>". */
const RAW_MARK = '\u0002';

/**
 * Mengganti komentar dengan spasi, menjaga jumlah baris. Raw string R"tanda( ... )tanda" diganti
 * penanda satu baris; isinya disimpan di `raws` dan baris barunya dipertahankan sesudah penanda.
 */
function stripComments(src: string, raws: string[]): string {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === 'R' && src[i + 1] === '"' && !isId(src[i - 1] ?? '')) {
      const open = src.indexOf('(', i + 2);
      const delim = open < 0 ? '' : src.slice(i + 2, open);
      const line = src.slice(0, i).split('\n').length;
      if (open < 0 || delim.length > 16 || /[\s\\()]/.test(delim)) throw new SourceError('Raw string harus berbentuk R"tanda( ... )tanda".', line);
      const close = src.indexOf(`)${delim}"`, open + 1);
      if (close < 0) throw new SourceError(`Raw string belum ditutup dengan )${delim}".`, line);
      const body = src.slice(open + 1, close);
      raws.push(body);
      out += `"${RAW_MARK}${raws.length - 1}"${'\n'.repeat(body.split('\n').length - 1)}`;
      i = close + delim.length + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const q = c;
      out += c;
      i++;
      while (i < src.length && src[i] !== q && src[i] !== '\n') {
        if (src[i] === '\\' && i + 1 < src.length) {
          out += src[i] + src[i + 1];
          i += 2;
          continue;
        }
        out += src[i++];
      }
      if (i < src.length && src[i] === q) out += src[i++];
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      i += 2;
      out += ' ';
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function tokenizeLine(text: string, line: number, out: Tok[], raws: readonly string[] = []): void {
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v') {
      i++;
      continue;
    }
    if (isIdStart(c)) {
      let j = i + 1;
      while (j < text.length && isId(text[j])) j++;
      out.push({ k: 'id', v: text.slice(i, j), line });
      i = j;
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(text[i + 1] ?? ''))) {
      i = readNumber(text, i, line, out);
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let s = '';
      while (j < text.length && text[j] !== '"') {
        if (text[j] === '\\') {
          const e = text[j + 1];
          if (e === 'x') {
            const m = /^[0-9a-fA-F]{1,2}/.exec(text.slice(j + 2));
            s += String.fromCharCode(m ? parseInt(m[0], 16) : 0);
            j += 2 + (m ? m[0].length : 0);
            continue;
          }
          s += String.fromCharCode(ESC[e] ?? e.charCodeAt(0));
          j += 2;
          continue;
        }
        s += text[j++];
      }
      if (j >= text.length) throw new SourceError('Teks (string) belum ditutup dengan tanda kutip ".', line);
      if (s.startsWith(RAW_MARK)) s = raws[Number(s.slice(1))] ?? '';
      const prev = out[out.length - 1];
      // "a" "b" digabung seperti di C.
      if (prev?.k === 'str') prev.v += s;
      else out.push({ k: 'str', v: s, line });
      i = j + 1;
      continue;
    }
    if (c === "'") {
      let j = i + 1;
      let n: number;
      if (text[j] === '\\') {
        n = ESC[text[j + 1]] ?? text.charCodeAt(j + 1);
        j += 2;
      } else {
        n = text.charCodeAt(j);
        j++;
      }
      if (text[j] !== "'") throw new SourceError("Karakter harus satu huruf di antara tanda kutip tunggal, mis. 'A'. Untuk teks, gunakan kutip ganda \"...\".", line);
      out.push({ k: 'char', v: text.slice(i, j + 1), n, line });
      i = j + 1;
      continue;
    }
    const op = OPS.find((o) => text.startsWith(o, i));
    if (!op) throw new SourceError(`Karakter "${c}" tidak dikenal di sini.`, line);
    out.push({ k: 'op', v: op, line });
    i += op.length;
  }
}

function readNumber(text: string, i: number, line: number, out: Tok[]): number {
  const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)([uUlLfF]*)/.exec(text.slice(i));
  if (!m) throw new SourceError('Angka tidak bisa dibaca.', line);
  const [whole, body, suffix] = m;
  if (isId(text[i + whole.length] ?? '')) throw new SourceError(`Angka "${text.slice(i).match(/^[A-Za-z0-9_.]+/)?.[0]}" tidak bisa dibaca.`, line);
  const sfx = suffix.toLowerCase();
  let n: number;
  let isFloat = false;
  if (/^0x/i.test(body)) n = parseInt(body.slice(2), 16);
  else if (/^0b/i.test(body)) n = parseInt(body.slice(2), 2);
  else if (/[.eE]/.test(body) || sfx.includes('f')) {
    n = parseFloat(body);
    isFloat = true;
  } else if (body.length > 1 && body[0] === '0') n = parseInt(body, 8);
  else n = parseInt(body, 10);
  out.push({ k: 'num', v: whole, n, isFloat, unsigned: sfx.includes('u'), long: sfx.includes('l'), line });
  return i + whole.length;
}

interface Macro {
  toks: Tok[];
  line: number;
}

/** Preprocessor + pemindai: #include dicatat, #define (tanpa parameter) diganti. */
export function lex(source: string): Lexed {
  const raws: string[] = [];
  const lines = stripComments(source, raws).split('\n');
  const raw: Tok[] = [];
  const includes: Lexed['includes'] = [];
  // PROGMEM (simpan di flash) tidak berpengaruh di simulator.
  const macros = new Map<string, Macro>([['PROGMEM', { toks: [], line: 0 }]]);
  lines.forEach((text, idx) => {
    const line = idx + 1;
    const d = /^\s*#\s*([A-Za-z_]*)\s*(.*)$/.exec(text);
    if (!d) {
      tokenizeLine(text, line, raw, raws);
      return;
    }
    const [, name, rest] = d;
    if (name === 'include') {
      const inc = /^[<"]([^>"]+)[>"]/.exec(rest);
      if (!inc) throw new SourceError('Bentuk #include tidak dikenal. Tulis seperti #include <Servo.h>.', line);
      includes.push({ name: inc[1], line });
      return;
    }
    if (name === 'define') {
      const m = /^([A-Za-z_][A-Za-z0-9_]*)(\(?)(.*)$/.exec(rest);
      if (!m) throw new SourceError('#define butuh nama, mis. #define LED 13.', line);
      if (m[2]) throw new SourceError(`Makro dengan parameter (#define ${m[1]}(...)) belum didukung.`, line, 'Tulis sebagai fungsi biasa, mis. int kali2(int x) { return x * 2; }.');
      const toks: Tok[] = [];
      tokenizeLine(m[3], line, toks);
      macros.set(m[1], { toks, line });
      return;
    }
    if (name === 'pragma') return;
    if (name === 'undef') {
      macros.delete(rest.trim());
      return;
    }
    throw new SourceError(`Perintah #${name} belum didukung.`, line);
  });
  return { toks: expand(raw, macros), includes };
}

function expand(toks: Tok[], macros: Map<string, Macro>, active: Set<string> = new Set()): Tok[] {
  const out: Tok[] = [];
  for (const t of toks) {
    const m = t.k === 'id' ? macros.get(t.v) : undefined;
    if (!m || active.has(t.v)) {
      out.push(t);
      continue;
    }
    const inner = expand(m.toks.map((x) => ({ ...x, line: t.line })), macros, new Set([...active, t.v]));
    out.push(...inner);
  }
  out.push(...(active.size ? [] : [{ k: 'eof' as const, v: '', line: (toks[toks.length - 1]?.line ?? 1) }]));
  return out;
}
