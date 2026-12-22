// Tipe C dan aturan konversinya, mengikuti ukuran tipe di board sungguhan.
import type { TypeSpec } from './ast';
import { SourceError } from './errors';

export type CType =
  | { k: 'int'; bits: 8 | 16 | 32 | 64; u: boolean; char?: boolean }
  | { k: 'bool' }
  | { k: 'float'; bits: 32 | 64 }
  | { k: 'void' }
  | { k: 'String' }
  | { k: 'cstr' }
  | { k: 'obj'; cls: string }
  | { k: 'array'; of: CType; n: number };

export interface BoardTypes {
  intBits: 16 | 32;
  doubleBits: 32 | 64;
}

export const I = (bits: 8 | 16 | 32 | 64, u = false): CType => ({ k: 'int', bits, u });
export const CHAR: CType = { k: 'int', bits: 8, u: false, char: true };
export const BOOL: CType = { k: 'bool' };
export const VOID: CType = { k: 'void' };
export const STRING: CType = { k: 'String' };
export const CSTR: CType = { k: 'cstr' };
export const F32: CType = { k: 'float', bits: 32 };
export const F64: CType = { k: 'float', bits: 64 };

export const isNum = (t: CType) => t.k === 'int' || t.k === 'bool' || t.k === 'float';
export const isText = (t: CType) => t.k === 'String' || t.k === 'cstr';
export const isIntegral = (t: CType) => t.k === 'int' || t.k === 'bool';

export function typeName(t: CType): string {
  switch (t.k) {
    case 'int':
      return t.char ? 'char' : `${t.u ? 'unsigned ' : ''}int${t.bits}`;
    case 'float':
      return t.bits === 32 ? 'float' : 'double';
    case 'array':
      return `array ${typeName(t.of)}[${t.n}]`;
    case 'obj':
      return t.cls;
    case 'cstr':
      return 'teks (char*)';
    default:
      return t.k;
  }
}

/** TypeSpec dari parser → CType untuk board ini. */
export function resolveType(s: TypeSpec, b: BoardTypes, classes: ReadonlySet<string>, enums: ReadonlySet<string>): CType {
  const u = s.unsigned;
  switch (s.base) {
    case 'void':
      return VOID;
    case 'bool':
    case 'boolean':
      return BOOL;
    case 'char':
      return u ? I(8, true) : CHAR;
    case 'byte':
    case 'uint8_t':
      return I(8, true);
    case 'int8_t':
      return I(8);
    case 'short':
    case 'int16_t':
      return I(16, u);
    case 'uint16_t':
      return I(16, true);
    case 'word':
      return I(b.intBits, true);
    case 'int':
      return I(b.intBits, u);
    case 'size_t':
      return I(b.intBits, true);
    case 'long':
    case 'int32_t':
      return I(32, u);
    case 'uint32_t':
      return I(32, true);
    case 'llong':
    case 'int64_t':
      return I(64, u);
    case 'uint64_t':
      return I(64, true);
    case 'float':
      return F32;
    case 'double':
      return b.doubleBits === 32 ? F32 : F64;
    case 'String':
      return STRING;
    case 'cstr':
      return CSTR;
  }
  if (enums.has(s.base)) return I(b.intBits);
  if (classes.has(s.base)) return { k: 'obj', cls: s.base };
  throw new SourceError(`Tipe "${s.base}" belum dikenal.`, s.line);
}

/** Fungsi pembungkus agar nilai tetap dalam rentang tipe bilangan bulat. */
export function wrapper(t: CType): (x: number) => number {
  if (t.k === 'bool') return (x) => (x ? 1 : 0);
  if (t.k !== 'int') return (x) => x;
  const { bits, u } = t;
  if (bits === 8) return u ? (x) => x & 0xff : (x) => (x << 24) >> 24;
  if (bits === 16) return u ? (x) => x & 0xffff : (x) => (x << 16) >> 16;
  if (bits === 32) return u ? (x) => x >>> 0 : (x) => x | 0;
  return u ? (x) => Number(BigInt.asUintN(64, BigInt(Math.trunc(x) || 0))) : (x) => Number(BigInt.asIntN(64, BigInt(Math.trunc(x) || 0)));
}

/** Promosi bilangan bulat C: char/short/bool → int. */
export function promote(t: CType, b: BoardTypes): CType {
  if (t.k === 'bool') return I(b.intBits);
  if (t.k === 'int' && t.bits < b.intBits) return I(b.intBits);
  if (t.k === 'int' && t.bits === b.intBits && t.char) return I(b.intBits);
  if (t.k === 'int' && t.bits === 8 && b.intBits === 16) return I(16);
  return t.k === 'int' ? { k: 'int', bits: t.bits, u: t.u } : t;
}

/** Konversi aritmetika biasa C untuk dua operand. */
export function usual(a: CType, c: CType, b: BoardTypes): CType {
  if (a.k === 'float' || c.k === 'float') {
    const bits = Math.max(a.k === 'float' ? a.bits : 32, c.k === 'float' ? c.bits : 32) as 32 | 64;
    return { k: 'float', bits };
  }
  const x = promote(a, b);
  const y = promote(c, b);
  if (x.k !== 'int' || y.k !== 'int') return I(b.intBits);
  if (x.bits === y.bits) return I(x.bits, x.u || y.u);
  const big = x.bits > y.bits ? x : y;
  return I(big.bits, big.u);
}

export function sameType(a: CType, b: CType): boolean {
  if (a.k !== b.k) return false;
  if (a.k === 'int' && b.k === 'int') return a.bits === b.bits && a.u === b.u;
  if (a.k === 'float' && b.k === 'float') return a.bits === b.bits;
  if (a.k === 'obj' && b.k === 'obj') return a.cls === b.cls;
  if (a.k === 'array' && b.k === 'array') return sameType(a.of, b.of);
  return true;
}

/** Teks angka seperti String(...) dan print(...) di Arduino. */
export function numText(v: number, t: CType, base = 10, decimals = 2): string {
  if (t.k === 'float') {
    if (Number.isNaN(v)) return 'nan';
    if (!Number.isFinite(v)) return 'inf';
    return v.toFixed(Math.max(0, Math.min(20, decimals)));
  }
  if (base !== 10) {
    const n = t.k === 'int' && t.bits === 64 ? BigInt.asUintN(64, BigInt(v)) : v >>> 0;
    return n.toString(base).toUpperCase();
  }
  return String(v);
}
