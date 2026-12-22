// Operator C: aritmetika dengan luapan sesuai ukuran tipe, perbandingan, bit, dan teks.
import type { CE, Compiler, Ev } from './compile';
import { RunError } from './errors';
import { I, STRING, isIntegral, isNum, isText, promote, typeName, usual, wrapper, type CType } from './types';

const CMP = new Set(['==', '!=', '<', '>', '<=', '>=']);

function needNum(c: Compiler, op: string, x: CE): void {
  if (!isNum(x.t)) c.fail(`Operator ${op} tidak bisa dipakai untuk nilai bertipe ${typeName(x.t)}.`, x.line, isText(x.t) ? 'Untuk teks, gunakan String dan fungsi-fungsinya.' : '');
}

function needInt(c: Compiler, op: string, x: CE): void {
  if (!isIntegral(x.t)) c.fail(`Operator ${op} hanya untuk bilangan bulat, bukan ${typeName(x.t)}.`, x.line, op === '%' ? 'Untuk sisa bagi bilangan pecahan, gunakan fmod(a, b).' : '');
}

function textBinary(c: Compiler, op: string, a: CE, b: CE, line: number): CE {
  if (op === '+') {
    if (a.t.k === 'String' || b.t.k === 'String') {
      const x = c.text(a);
      const y = c.text(b);
      return { t: STRING, ev: (L) => (x(L) as string) + (y(L) as string), line };
    }
    if (isText(a.t) && isText(b.t)) c.fail('Dua teks tidak bisa langsung dijumlahkan dengan +.', line, 'Bungkus salah satunya dengan String(...), mis. String("Halo ") + "dunia".');
    c.fail('Teks dan angka tidak bisa langsung dijumlahkan dengan +.', line, 'Gunakan String(...), mis. "Jarak " + String(cm) + " cm".');
  }
  if (CMP.has(op)) {
    if (!isText(a.t) || !isText(b.t)) c.fail('Teks hanya bisa dibandingkan dengan teks.', line, "Untuk satu karakter, gunakan kutip tunggal: 'A'.");
    const x = a.ev;
    const y = b.ev;
    const f = cmpFn(op);
    return { t: I(c.bt.intBits), ev: (L) => (f((x(L) as string) < (y(L) as string) ? -1 : (x(L) as string) > (y(L) as string) ? 1 : 0, 0) ? 1 : 0), line };
  }
  return c.fail(`Operator ${op} tidak bisa dipakai untuk teks.`, line);
}

function cmpFn(op: string): (x: number, y: number) => boolean {
  switch (op) {
    case '==':
      return (x, y) => x === y;
    case '!=':
      return (x, y) => x !== y;
    case '<':
      return (x, y) => x < y;
    case '>':
      return (x, y) => x > y;
    case '<=':
      return (x, y) => x <= y;
    default:
      return (x, y) => x >= y;
  }
}

const big = (v: number) => BigInt(Math.trunc(v));

export function binary(c: Compiler, op: string, a: CE, b: CE, line: number): CE {
  const INT = I(c.bt.intBits);
  if (op === '&&' || op === '||') {
    const x = c.truthy(a);
    const y = c.truthy(b);
    return { t: INT, ev: op === '&&' ? (L) => (x(L) && y(L) ? 1 : 0) : (L) => (x(L) || y(L) ? 1 : 0), line };
  }
  if (isText(a.t) || isText(b.t)) return textBinary(c, op, a, b, line);
  needNum(c, op, a);
  needNum(c, op, b);

  if (op === '<<' || op === '>>') {
    needInt(c, op, a);
    needInt(c, op, b);
    const T = promote(a.t, c.bt) as CType & { k: 'int' };
    const x = c.conv(a, T);
    const y = c.conv(b, I(32));
    const w = wrapper(T);
    if (op === '<<') {
      if (T.bits === 64) return { t: T, ev: (L) => w(Number(big(x(L) as number) << BigInt((y(L) as number) & 63))), line };
      if (T.bits === 32) return { t: T, ev: T.u ? (L) => ((x(L) as number) << (y(L) as number)) >>> 0 : (L) => (x(L) as number) << (y(L) as number), line };
      return { t: T, ev: (L) => w((x(L) as number) * 2 ** ((y(L) as number) & 31)), line };
    }
    if (T.bits === 64) return { t: T, ev: (L) => w(Number(big(x(L) as number) >> BigInt((y(L) as number) & 63))), line };
    return { t: T, ev: T.u && T.bits === 32 ? (L) => (x(L) as number) >>> (y(L) as number) : (L) => (x(L) as number) >> (y(L) as number), line };
  }

  const T = usual(a.t, b.t, c.bt);
  const x = c.conv(a, T);
  const y = c.conv(b, T);
  if (CMP.has(op)) {
    const f = cmpFn(op);
    return { t: INT, ev: (L) => (f(x(L) as number, y(L) as number) ? 1 : 0), line };
  }
  if (T.k === 'float') return floatOp(c, op, T.bits, x, y, line, T);
  const t = T as CType & { k: 'int' };
  const w = wrapper(t);
  switch (op) {
    case '+':
      return { t, ev: (L) => w((x(L) as number) + (y(L) as number)), line };
    case '-':
      return { t, ev: (L) => w((x(L) as number) - (y(L) as number)), line };
    case '*':
      if (t.bits === 32) return { t, ev: t.u ? (L) => Math.imul(x(L) as number, y(L) as number) >>> 0 : (L) => Math.imul(x(L) as number, y(L) as number), line };
      if (t.bits === 64) return { t, ev: (L) => w(Number(big(x(L) as number) * big(y(L) as number))), line };
      return { t, ev: (L) => w((x(L) as number) * (y(L) as number)), line };
    case '/':
    case '%': {
      const div = op === '/';
      return {
        t,
        ev: (L) => {
          const p = x(L) as number;
          const q = y(L) as number;
          if (q === 0) throw new RunError(div ? 'Pembagian dengan nol.' : 'Sisa bagi (%) dengan nol.', line);
          return w(div ? Math.trunc(p / q) : p % q);
        },
        line,
      };
    }
    case '&':
    case '|':
    case '^': {
      if (t.bits === 64) {
        const g = op === '&' ? (p: bigint, q: bigint) => p & q : op === '|' ? (p: bigint, q: bigint) => p | q : (p: bigint, q: bigint) => p ^ q;
        return { t, ev: (L) => w(Number(g(big(x(L) as number), big(y(L) as number)))), line };
      }
      const g = op === '&' ? (p: number, q: number) => p & q : op === '|' ? (p: number, q: number) => p | q : (p: number, q: number) => p ^ q;
      return { t, ev: (L) => w(g(x(L) as number, y(L) as number)), line };
    }
  }
  return c.fail(`Operator ${op} belum didukung.`, line);
}

function floatOp(c: Compiler, op: string, bits: 32 | 64, x: Ev, y: Ev, line: number, t: CType): CE {
  const r = bits === 32 ? Math.fround : (v: number) => v;
  switch (op) {
    case '+':
      return { t, ev: (L) => r((x(L) as number) + (y(L) as number)), line };
    case '-':
      return { t, ev: (L) => r((x(L) as number) - (y(L) as number)), line };
    case '*':
      return { t, ev: (L) => r((x(L) as number) * (y(L) as number)), line };
    case '/':
      return { t, ev: (L) => r((x(L) as number) / (y(L) as number)), line };
  }
  return c.fail(`Operator ${op} hanya untuk bilangan bulat, bukan bilangan pecahan.`, line, op === '%' ? 'Gunakan fmod(a, b) untuk sisa bagi bilangan pecahan.' : 'Ubah dulu ke bilangan bulat, mis. (int)nilai.');
}

export function unary(c: Compiler, op: string, a: CE, post: boolean, line: number): CE {
  if (op === '++' || op === '--') {
    if (!a.set) c.fail(`${op} hanya untuk variabel.`, line);
    if (a.isConst) c.fail('Nilai const tidak bisa diubah.', line);
    needNum(c, op, a);
    const d = op === '++' ? 1 : -1;
    const t = a.t;
    const w = t.k === 'float' && t.bits === 32 ? Math.fround : wrapper(t);
    const get = a.ev;
    const set = a.set;
    return {
      t,
      ev: post
        ? (L) => {
            const v = get(L) as number;
            set(L, w(v + d));
            return v;
          }
        : (L) => {
            const v = w((get(L) as number) + d);
            set(L, v);
            return v;
          },
      line,
    };
  }
  if (op === '!') {
    const x = c.truthy(a);
    return c.fold({ t: I(c.bt.intBits), ev: (L) => (x(L) ? 0 : 1), line }, [a]);
  }
  needNum(c, op, a);
  const T = promote(a.t, c.bt);
  const x = c.conv(a, T);
  if (op === '+') return c.fold({ t: T, ev: x, line }, [a]);
  if (op === '-') {
    const w = T.k === 'float' ? (v: number) => v : wrapper(T);
    return c.fold({ t: T, ev: (L) => w(-(x(L) as number)), line }, [a]);
  }
  needInt(c, op, a);
  const w = wrapper(T);
  if (T.k === 'int' && T.bits === 64) return c.fold({ t: T, ev: (L) => w(Number(~big(x(L) as number))), line }, [a]);
  return c.fold({ t: T, ev: (L) => w(~(x(L) as number)), line }, [a]);
}
