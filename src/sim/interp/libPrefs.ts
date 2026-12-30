// Preferences.h (ESP32) untuk penerjemah. Penyimpanannya PrefStore di Hal, sama dengan mesin wasm.
import type { CE, ClassDef, Compiler, Frame } from './compile';
import { arity, ce } from './libClasses';
import type { PrefType } from '../prefs';
import { BOOL, F32, F64, I, STRING, VOID, type CType } from './types';

interface PrefsState {
  h: number;
}

/** Jenis put…/get… → jenis C++ dan jenis nilai yang disimpan. */
const KINDS: Record<string, { t: CType; store: Exclude<PrefType, 'str'>; bytes: number }> = {
  Char: { t: I(8), store: 'int', bytes: 1 },
  UChar: { t: I(8, true), store: 'uint', bytes: 1 },
  Short: { t: I(16), store: 'int', bytes: 2 },
  UShort: { t: I(16, true), store: 'uint', bytes: 2 },
  Int: { t: I(32), store: 'int', bytes: 4 },
  UInt: { t: I(32, true), store: 'uint', bytes: 4 },
  Long: { t: I(32), store: 'int', bytes: 4 },
  ULong: { t: I(32, true), store: 'uint', bytes: 4 },
  Long64: { t: I(64), store: 'int', bytes: 8 },
  ULong64: { t: I(64, true), store: 'uint', bytes: 8 },
  Float: { t: F32, store: 'float', bytes: 4 },
  Double: { t: F64, store: 'float', bytes: 8 },
  Bool: { t: BOOL, store: 'bool', bytes: 1 },
};

const text = (c: Compiler, e: CE) => c.text(e) as (L: Frame) => string;
type Method = ClassDef['methods'][string];

function putNum(name: string, kind: (typeof KINDS)[string]): Method {
  return (self, args, line, c) => {
    arity(c, `put${name}`, args, 2, 2, line);
    const key = text(c, args[0]);
    const value = c.conv(args[1], kind.t) as (L: Frame) => number;
    const g = self.ev as (L: Frame) => PrefsState;
    const rt = c.rt;
    return ce(I(32, true), (L) => {
      const v = value(L);
      return rt.hal!.prefs.put(g(L).h, key(L), { t: kind.store, v: kind.store === 'bool' ? (v ? 1 : 0) : v }, kind.bytes);
    }, line);
  };
}

function getNum(name: string, kind: (typeof KINDS)[string]): Method {
  return (self, args, line, c) => {
    arity(c, `get${name}`, args, 1, 2, line);
    const key = text(c, args[0]);
    const def = args[1] ? (c.conv(args[1], kind.t) as (L: Frame) => number) : () => (kind.store === 'float' ? Number.NaN : 0);
    const g = self.ev as (L: Frame) => PrefsState;
    const rt = c.rt;
    const raw = ce(F64, (L) => {
      const v = rt.hal!.prefs.get(g(L).h, key(L), kind.store);
      return typeof v?.v === 'number' ? v.v : def(L);
    }, line);
    return { ...raw, t: kind.t, ev: c.conv(raw, kind.t) };
  };
}

export function preferencesClass(): ClassDef {
  const methods: ClassDef['methods'] = {
    begin: (self, args, line, c) => {
      arity(c, 'begin', args, 1, 3, line);
      const name = text(c, args[0]);
      const ro = args[1] ? (c.conv(args[1], BOOL) as (L: Frame) => number) : () => 0;
      const g = self.ev as (L: Frame) => PrefsState;
      const rt = c.rt;
      return ce(BOOL, (L) => {
        const s = g(L);
        if (s.h >= 0) rt.hal!.prefs.end(s.h);
        s.h = rt.hal!.prefs.begin(name(L), ro(L) !== 0);
        return s.h >= 0 ? 1 : 0;
      }, line);
    },
    end: (self, args, line, c) => {
      arity(c, 'end', args, 0, 0, line);
      const g = self.ev as (L: Frame) => PrefsState;
      const rt = c.rt;
      return ce(VOID, (L) => {
        const s = g(L);
        if (s.h >= 0) rt.hal!.prefs.end(s.h);
        s.h = -1;
      }, line);
    },
    clear: (self, args, line, c) => {
      arity(c, 'clear', args, 0, 0, line);
      const g = self.ev as (L: Frame) => PrefsState;
      const rt = c.rt;
      return ce(BOOL, (L) => (rt.hal!.prefs.clear(g(L).h) ? 1 : 0), line);
    },
    remove: (self, args, line, c) => {
      arity(c, 'remove', args, 1, 1, line);
      const key = text(c, args[0]);
      const g = self.ev as (L: Frame) => PrefsState;
      const rt = c.rt;
      return ce(BOOL, (L) => (rt.hal!.prefs.remove(g(L).h, key(L)) ? 1 : 0), line);
    },
    isKey: (self, args, line, c) => {
      arity(c, 'isKey', args, 1, 1, line);
      const key = text(c, args[0]);
      const g = self.ev as (L: Frame) => PrefsState;
      const rt = c.rt;
      return ce(BOOL, (L) => (rt.hal!.prefs.isKey(g(L).h, key(L)) ? 1 : 0), line);
    },
    freeEntries: (_s, args, line, c) => {
      arity(c, 'freeEntries', args, 0, 0, line);
      const rt = c.rt;
      return ce(I(32, true), () => rt.hal!.prefs.freeEntries(), line);
    },
    putString: (self, args, line, c) => {
      arity(c, 'putString', args, 2, 2, line);
      const key = text(c, args[0]);
      const value = text(c, args[1]);
      const g = self.ev as (L: Frame) => PrefsState;
      const rt = c.rt;
      return ce(I(32, true), (L) => {
        const v = value(L);
        return rt.hal!.prefs.put(g(L).h, key(L), { t: 'str', v }, v.length);
      }, line);
    },
    getString: (self, args, line, c) => {
      arity(c, 'getString', args, 1, 2, line);
      const key = text(c, args[0]);
      const def = args[1] ? text(c, args[1]) : () => '';
      const g = self.ev as (L: Frame) => PrefsState;
      const rt = c.rt;
      return ce(STRING, (L) => {
        const v = rt.hal!.prefs.get(g(L).h, key(L), 'str');
        return typeof v?.v === 'string' ? v.v : def(L);
      }, line);
    },
  };
  for (const [name, kind] of Object.entries(KINDS)) {
    methods[`put${name}`] = putNum(name, kind);
    methods[`get${name}`] = getNum(name, kind);
  }
  return {
    construct: (args, line, c) => {
      arity(c, 'Preferences', args, 0, 0, line);
      return () => ({ h: -1 }) satisfies PrefsState;
    },
    methods,
  };
}
