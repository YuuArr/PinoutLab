// Mengubah AST menjadi closure JavaScript yang siap dijalankan, sambil memeriksa tipe seperti compiler C.
// Sengaja satu berkas (> 800 baris): penyusun pernyataan, ekspresi, dan lingkup saling memanggil dan berbagi keadaan.
import type { Declarator, Expr, Stmt, Top, TypeSpec } from './ast';
import { RunError, SourceError } from './errors';
import type { Hal } from './hal';
import { binary, unary } from './ops';
import {
  BOOL, CHAR, CSTR, F32, F64, I, STRING, VOID, isNum, isText, numText, resolveType, sameType, typeName, usual, wrapper,
  type BoardTypes, type CType,
} from './types';

/** Variabel lokal satu panggilan fungsi, diakses lewat nomor slot. */
export type Frame = unknown[];
export type Ev = (L: Frame) => unknown;
export type Exec = (L: Frame) => number;

/** Ekspresi yang sudah disusun. */
export interface CE {
  t: CType;
  ev: Ev;
  /** Ada bila ekspresi bisa ditulisi (lvalue). */
  set?: (L: Frame, v: unknown) => void;
  /** Nilai konstanta bila diketahui saat menyusun. */
  konst?: number | string;
  isConst?: boolean;
  line: number;
}

export const NORMAL = 0;
export const BREAK = 1;
export const CONTINUE = 2;
export const RETURN = 3;
/** Setiap sekian putaran tanpa delay, mesin memberi kesempatan UI diperbarui. */
const BUDGET = 2048;

export interface Rt {
  hal: Hal | null;
  ret: unknown;
  depth: number;
  maxDepth: number;
  budget: number;
}

export interface ClassDef {
  fields?: Record<string, CType>;
  /** Objek bernilai (mis. DateTime): boleh dibuat sebagai nilai, disalin, dan dikembalikan fungsi. */
  value?: boolean;
  /** Membuat objek saat program dimulai. */
  construct(args: CE[], line: number, c: Compiler): (L: Frame) => object;
  methods: Record<string, (self: CE, args: CE[], line: number, c: Compiler) => CE>;
}

export interface Lib {
  classes: Map<string, ClassDef>;
  /** Nama tunggal: konstanta, register, objek global (Serial, WiFi). */
  ids: Map<string, (line: number, c: Compiler) => CE>;
  functions: Map<string, (args: CE[], line: number, c: Compiler) => CE>;
  /** Pesan khusus untuk nama yang dikenal tetapi tidak tersedia di board ini. */
  explainUnknown(name: string): [string, string] | undefined;
}

interface VarSym {
  k: 'var';
  t: CType;
  global: boolean;
  slot: number;
  isConst: boolean;
  konst?: number | string;
}
interface EnumSym {
  k: 'enum';
  v: number;
}
type Sym = VarSym | EnumSym;

interface Fn {
  name: string;
  ret: CType;
  params: { t: CType; name: string; def?: Expr }[];
  nLocals: number;
  body?: Exec;
  line: number;
  defined: boolean;
  used?: boolean;
}

export interface Program {
  init: () => void;
  setup?: () => void;
  loop?: () => void;
  main?: () => void;
}

const MAX_SUGGEST_DISTANCE = 2;

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1));
  return d[a.length][b.length];
}

/** Tipe rujukan fungsi (callback); nilainya () => void. */
export const FUNC_REF: CType = { k: 'obj', cls: '(fungsi)' };

export class Compiler {
  readonly G: unknown[] = [];
  readonly rt: Rt;
  private readonly scopes: Map<string, Sym>[] = [new Map()];
  private readonly funcs = new Map<string, Fn>();
  private readonly enums = new Set<string>();
  private fn: Fn | null = null;
  private inLoop = 0;
  private inSwitch = 0;
  private readonly inits: Ev[] = [];

  constructor(
    readonly bt: BoardTypes,
    readonly lib: Lib,
    readonly kind: 'arduino' | 'c',
  ) {
    this.rt = { hal: null, ret: undefined, depth: 0, maxDepth: bt.intBits === 16 ? 200 : 1000, budget: BUDGET };
  }

  get hal(): Hal {
    return this.rt.hal!;
  }

  fail(msg: string, line: number, hint = ''): never {
    throw new SourceError(msg, line, hint);
  }

  type(s: TypeSpec): CType {
    return resolveType(s, this.bt, new Set(this.lib.classes.keys()), this.enums);
  }

  // ---------- program ----------

  compile(tops: Top[]): Program {
    for (const t of tops) if (t.k === 'func') this.declareFunc(t);
    for (const t of tops) {
      if (t.k === 'enum') this.declareEnum(t);
      else if (t.k === 'decl') this.globalDecl(t);
      else if (t.body) this.defineFunc(t);
    }
    for (const f of this.funcs.values()) if (!f.defined && f.used) this.fail(`Fungsi ${f.name}() dideklarasikan tetapi isinya belum ditulis.`, f.line);
    const inits = this.inits;
    const run = (name: string): (() => void) | undefined => {
      const f = this.funcs.get(name);
      if (!f) return undefined;
      return () => {
        f.body!(new Array(f.nLocals));
      };
    };
    const program: Program = { init: () => inits.forEach((f) => f([])) };
    if (this.kind === 'arduino') {
      if (!this.funcs.has('setup')) this.fail('Fungsi setup() belum ada.', 1, 'Setiap sketch Arduino butuh void setup() { } dan void loop() { }.');
      if (!this.funcs.has('loop')) this.fail('Fungsi loop() belum ada.', 1, 'Setiap sketch Arduino butuh void setup() { } dan void loop() { }.');
      program.setup = run('setup');
      program.loop = run('loop');
    } else {
      if (!this.funcs.has('main')) this.fail('Fungsi main() belum ada.', 1, 'Program C untuk ATmega dimulai dari int main(void) { ... }.');
      program.main = run('main');
    }
    return program;
  }

  private declareEnum(t: Top & { k: 'enum' }): void {
    if (t.name) this.enums.add(t.name);
    let next = 0;
    for (const it of t.items) {
      if (it.v) next = this.konstNum(this.expr(it.v), 'Nilai enum');
      this.define(it.name, { k: 'enum', v: next }, it.line);
      next++;
    }
  }

  private declareFunc(t: Top & { k: 'func' }): void {
    const ret = t.ret.base === 'auto' ? this.fail('Tipe kembalian auto belum didukung.', t.line) : this.type(t.ret);
    const params = t.params.map((p) => {
      let pt = this.type(p.type);
      if (pt.k === 'void') this.fail('Parameter tidak boleh bertipe void.', t.line);
      if (p.array) pt = { k: 'array', of: pt, n: -1 };
      return { t: pt, name: p.name, def: p.def };
    });
    const old = this.funcs.get(t.name);
    if (old) {
      if (old.defined && t.body) this.fail(`Fungsi ${t.name}() ditulis dua kali.`, t.line, `Versi pertama ada di baris ${old.line}. Beri nama berbeda (fungsi dengan nama sama belum didukung).`);
      if (old.params.length !== params.length) this.fail(`Fungsi ${t.name}() dengan jumlah parameter berbeda belum didukung.`, t.line, 'Beri nama berbeda untuk tiap versi.');
      if (t.body) {
        old.defined = true;
        old.line = t.line;
      }
      return;
    }
    if (this.lib.functions.has(t.name)) this.fail(`Nama ${t.name}() sudah dipakai fungsi bawaan Arduino.`, t.line, 'Pilih nama lain untuk fungsi Anda.');
    if (this.kind === 'arduino' && t.name === 'main') this.fail('Sketch Arduino tidak memakai main().', t.line, 'Tulis kode di setup() dan loop().');
    this.funcs.set(t.name, { name: t.name, ret, params, nLocals: 0, line: t.line, defined: !!t.body });
  }

  private defineFunc(t: Top & { k: 'func' }): void {
    const f = this.funcs.get(t.name)!;
    this.fn = f;
    this.scopes.push(new Map());
    f.params.forEach((p) => this.define(p.name, { k: 'var', t: p.t, global: false, slot: f.nLocals++, isConst: false }, t.line));
    const body = this.block(t.body!, false);
    this.scopes.pop();
    this.fn = null;
    f.body = body;
  }

  private globalDecl(d: Stmt & { k: 'decl' }): void {
    for (const x of d.decls) this.declVar(d.type, x, true, d.isStatic);
  }

  // ---------- simbol ----------

  private define(name: string, sym: Sym, line: number): void {
    const scope = this.scopes[this.scopes.length - 1];
    if (scope.has(name)) this.fail(`"${name}" sudah dibuat sebelumnya di bagian yang sama.`, line, 'Beri nama lain, atau hapus tipe di depannya untuk mengubah nilai variabel yang sudah ada.');
    if (this.scopes.length === 1 && (this.funcs.has(name) || this.lib.functions.has(name) || this.lib.ids.has(name))) this.fail(`Nama "${name}" sudah dipakai.`, line, 'Pilih nama lain.');
    scope.set(name, sym);
  }

  private lookup(name: string): Sym | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const s = this.scopes[i].get(name);
      if (s) return s;
    }
    return undefined;
  }

  private unknown(name: string, line: number): never {
    const special = this.lib.explainUnknown(name);
    if (special) this.fail(special[0], line, special[1]);
    const pool = [...this.scopes.flatMap((s) => [...s.keys()]), ...this.funcs.keys(), ...this.lib.functions.keys(), ...this.lib.ids.keys(), ...this.lib.classes.keys()];
    let best: string | undefined;
    let bestD = MAX_SUGGEST_DISTANCE + 1;
    for (const p of pool) {
      const dd = distance(name, p);
      if (dd < bestD) {
        bestD = dd;
        best = p;
      }
    }
    this.fail(`"${name}" belum dikenal.`, line, best ? `Maksud Anda ${best}?` : 'Periksa ejaan (huruf besar/kecil berpengaruh), atau buat variabelnya dulu.');
  }

  // ---------- nilai awal dan konversi ----------

  zero(t: CType): unknown {
    if (t.k === 'String' || t.k === 'cstr') return '';
    if (t.k === 'array') return Array.from({ length: Math.max(0, t.n) }, () => this.zero(t.of));
    if (t.k === 'obj') return undefined;
    return 0;
  }

  private fits(f: CType, to: CType): boolean {
    if (f.k === 'bool') return true;
    if (f.k !== 'int' || to.k !== 'int') return false;
    if (f.bits === to.bits) return f.u === to.u;
    if (f.bits > to.bits) return false;
    return to.u ? f.u : true;
  }

  /** Konversi implisit ke tipe tujuan (seperti saat assignment atau memanggil fungsi). */
  conv(e: CE, to: CType, line = e.line): Ev {
    const f = e.t;
    const ev = e.ev;
    if (to.k === 'void') return ev;
    if (to.k === 'bool') {
      if (isNum(f)) return (L) => (ev(L) ? 1 : 0);
      if (f.k === 'obj') return () => 1;
      return this.badConv(f, to, line);
    }
    if (to.k === 'int') {
      if (f.k === 'int' || f.k === 'bool') {
        if (this.fits(f, to)) return ev;
        const w = wrapper(to);
        return (L) => w(ev(L) as number);
      }
      if (f.k === 'float') {
        const w = wrapper(to);
        return (L) => w(Math.trunc(ev(L) as number));
      }
      if (f.k === 'cstr' && e.konst !== undefined && String(e.konst).length === 1 && to.char) return this.badConv(f, to, line, "Untuk satu karakter, gunakan kutip tunggal: 'A'.");
      return this.badConv(f, to, line);
    }
    if (to.k === 'float') {
      if (!isNum(f)) return this.badConv(f, to, line);
      if (to.bits === 32 && !(f.k === 'float' && f.bits === 32)) return (L) => Math.fround(ev(L) as number);
      return ev;
    }
    if (to.k === 'String') return this.text(e);
    if (to.k === 'cstr') {
      if (isText(f)) return ev;
      if (f.k === 'array' && f.of.k === 'int' && f.of.bits === 8) return this.text(e);
      return this.badConv(f, to, line);
    }
    if (to.k === 'obj') {
      if (f.k === 'obj' && f.cls === to.cls) return ev;
      return this.badConv(f, to, line);
    }
    if (to.k === 'array') {
      if (f.k === 'array') return ev;
      return this.badConv(f, to, line, 'Kirim nama array-nya, tanpa [ ].');
    }
    return ev;
  }

  private badConv(f: CType, to: CType, line: number, hint = ''): never {
    const h = hint || (isText(f) && isNum(to) ? 'Gunakan .toInt() atau .toFloat() untuk mengubah String menjadi angka.' : isNum(f) && to.k === 'cstr' ? 'Bungkus dengan String(...) bila ingin mengubah angka menjadi teks.' : '');
    this.fail(`Nilai bertipe ${typeName(f)} tidak bisa dipakai sebagai ${typeName(to)}.`, line, h);
  }

  /** Ubah nilai apa pun menjadi teks, seperti String(x). */
  text(e: CE): Ev {
    const { t, ev } = e;
    if (isText(t)) return ev;
    if (t.k === 'int' && t.char) return (L) => String.fromCharCode((ev(L) as number) & 0xff);
    if (t.k === 'int') return (L) => String(ev(L));
    if (t.k === 'bool') return (L) => (ev(L) ? '1' : '0');
    if (t.k === 'float') return (L) => numText(ev(L) as number, t);
    if (t.k === 'array' && t.of.k === 'int' && t.of.bits === 8) {
      return (L) => {
        const a = ev(L) as number[];
        let s = '';
        for (const c of a) {
          if (!c) break;
          s += String.fromCharCode(c & 0xff);
        }
        return s;
      };
    }
    return this.fail(`Nilai bertipe ${typeName(t)} tidak bisa diubah menjadi teks.`, e.line);
  }

  truthy(e: CE): (L: Frame) => boolean {
    const ev = e.ev;
    if (isNum(e.t)) return (L) => ev(L) !== 0;
    if (e.t.k === 'obj' || isText(e.t)) return () => true;
    return this.fail(`Nilai bertipe ${typeName(e.t)} tidak bisa dipakai sebagai syarat (benar/salah).`, e.line);
  }

  konstNum(e: CE, what: string): number {
    if (typeof e.konst !== 'number') this.fail(`${what} harus berupa angka tetap (konstanta).`, e.line, 'Gunakan angka langsung atau variabel const yang nilainya angka.');
    return e.konst;
  }

  /** Lipat konstanta: bila semua operand konstan, hitung sekarang. */
  fold(ce: CE, parts: CE[]): CE {
    if (parts.every((p) => p.konst !== undefined) && (isNum(ce.t) || isText(ce.t))) {
      try {
        const v = ce.ev([]);
        if (typeof v === 'number' || typeof v === 'string') ce.konst = v;
      } catch (err) {
        if (err instanceof RunError) this.fail(err.reason, err.line);
        throw err;
      }
    }
    return ce;
  }

  // ---------- deklarasi ----------

  private declVar(spec: TypeSpec, d: Declarator, global: boolean, isStatic: boolean): Exec | undefined {
    let t: CType;
    if (spec.base === 'auto') {
      if (!d.init || d.init.k === 'init') this.fail('Variabel auto butuh nilai awal.', d.line);
      t = this.expr(d.init).t;
      if (t.k === 'array') this.fail('auto untuk array belum didukung.', d.line);
    } else t = this.type(spec);
    if (t.k === 'void') this.fail(`Variabel "${d.name}" tidak boleh bertipe void.`, d.line);
    if (d.dims.length) t = this.arrayType(t, d);
    const persistent = global || isStatic;
    const slot = persistent ? this.G.length : this.fn!.nLocals++;
    if (persistent) this.G.push(undefined);
    const make = this.initializer(t, d);
    const sym: VarSym = { k: 'var', t, global: persistent, slot, isConst: spec.isConst };
    if (spec.isConst && d.init && d.init.k !== 'init' && isNum(t)) {
      const ce = this.expr(d.init);
      if (ce.konst !== undefined) sym.konst = this.conv(ce, t)([]) as number;
    }
    if (spec.isConst && !d.init && !d.ctorArgs && t.k !== 'obj') this.fail(`Konstanta "${d.name}" harus diberi nilai saat dibuat.`, d.line);
    this.define(d.name, sym, d.line);
    if (persistent) {
      const G = this.G;
      this.inits.push(() => {
        G[slot] = make([]);
      });
      return undefined;
    }
    return (L) => {
      L[slot] = make(L);
      return NORMAL;
    };
  }

  private arrayType(base: CType, d: Declarator): CType {
    let t = base;
    for (let i = d.dims.length - 1; i >= 0; i--) {
      const dim = d.dims[i];
      let n: number;
      if (dim) n = this.konstNum(this.expr(dim), 'Ukuran array');
      else if (i === 0 && d.init?.k === 'init') n = d.init.items.length;
      else if (i === 0 && d.init?.k === 'str') n = d.init.v.length + 1;
      else this.fail('Ukuran array harus ditulis, mis. int nilai[5];', d.line);
      if (n <= 0 || n > 10000) this.fail('Ukuran array harus antara 1 dan 10000.', d.line);
      t = { k: 'array', of: t, n };
    }
    return t;
  }

  private initializer(t: CType, d: Declarator): Ev {
    if (t.k === 'obj') {
      const cls = this.lib.classes.get(t.cls)!;
      let args = d.ctorArgs ?? [];
      // `Keypad kp = Keypad(...);` sama dengan `Keypad kp(...);`.
      const init = d.init;
      if (init?.k === 'ctor' && init.type.base === t.cls) args = init.args;
      else if (init?.k === 'call' && init.fn.k === 'id' && init.fn.name === t.cls) args = init.args;
      else if (init && cls.value) {
        const v = this.expr(init);
        if (v.t.k !== 'obj' || v.t.cls !== t.cls) this.fail(`Nilai awal "${d.name}" harus bertipe ${t.cls}.`, d.line);
        return v.ev;
      } else if (init) this.fail(`Objek ${t.cls} dibuat tanpa tanda =, mis. ${t.cls} ${d.name};`, d.line);
      return cls.construct(args.map((a) => this.expr(a)), d.line, this);
    }
    if (d.ctorArgs) {
      if (d.ctorArgs.length !== 1 || t.k === 'array') this.fail(`Nilai awal "${d.name}" tidak bisa dibaca.`, d.line);
      return this.conv(this.expr(d.ctorArgs[0]), t);
    }
    if (!d.init) {
      const z = () => this.zero(t);
      return z;
    }
    return this.initValue(t, d.init);
  }

  private initValue(t: CType, init: Expr): Ev {
    if (t.k === 'array') {
      if (init.k === 'str' && t.of.k === 'int' && t.of.bits === 8) {
        if (init.v.length + 1 > t.n) this.fail(`Teks "${init.v}" terlalu panjang untuk array berukuran ${t.n}.`, init.line);
        const codes = [...init.v].map((c) => c.charCodeAt(0));
        return () => Array.from({ length: t.n }, (_, i) => codes[i] ?? 0);
      }
      if (init.k !== 'init') this.fail('Array diberi nilai awal dengan kurung kurawal, mis. {1, 2, 3}.', init.line);
      if (init.items.length > t.n) this.fail(`Nilai awal terlalu banyak untuk array berukuran ${t.n}.`, init.line);
      const items = init.items.map((it) => this.initValue(t.of, it));
      return (L) => Array.from({ length: t.n }, (_, i) => (i < items.length ? items[i](L) : this.zero(t.of)));
    }
    if (init.k === 'init') {
      if (init.items.length !== 1) this.fail('Kurung kurawal hanya untuk array.', init.line);
      return this.initValue(t, init.items[0]);
    }
    return this.conv(this.expr(init), t);
  }

  // ---------- pernyataan ----------

  private block(b: Stmt & { k: 'block' }, scope = true): Exec {
    if (scope) this.scopes.push(new Map());
    const list = b.body.map((s) => this.stmt(s)).filter((x): x is Exec => !!x);
    if (scope) this.scopes.pop();
    return seq(list);
  }

  private tick(): () => void {
    const rt = this.rt;
    return () => {
      if (--rt.budget <= 0) {
        rt.budget = BUDGET;
        rt.hal!.periodic();
      }
    };
  }

  stmt(s: Stmt): Exec | undefined {
    switch (s.k) {
      case 'block':
        return this.block(s);
      case 'empty':
        return undefined;
      case 'decl': {
        const parts = s.decls.map((d) => this.declVar(s.type, d, false, s.isStatic)).filter((x): x is Exec => !!x);
        return seq(parts);
      }
      case 'expr': {
        const ev = this.expr(s.e).ev;
        return (L) => {
          ev(L);
          return NORMAL;
        };
      }
      case 'if': {
        const c = this.truthy(this.expr(s.c));
        const t = this.stmt(s.t) ?? (() => NORMAL);
        const f = s.f ? (this.stmt(s.f) ?? (() => NORMAL)) : undefined;
        return f ? (L) => (c(L) ? t(L) : f(L)) : (L) => (c(L) ? t(L) : NORMAL);
      }
      case 'while':
      case 'do': {
        const c = this.truthy(this.expr(s.c));
        this.inLoop++;
        const body = this.stmt(s.body) ?? (() => NORMAL);
        this.inLoop--;
        const tick = this.tick();
        if (s.k === 'while')
          return (L) => {
            while (c(L)) {
              tick();
              const r = body(L);
              if (r === BREAK) break;
              if (r === RETURN) return r;
            }
            return NORMAL;
          };
        return (L) => {
          do {
            tick();
            const r = body(L);
            if (r === BREAK) break;
            if (r === RETURN) return r;
          } while (c(L));
          return NORMAL;
        };
      }
      case 'for': {
        this.scopes.push(new Map());
        const init = s.init ? this.stmt(s.init) : undefined;
        const c = s.c ? this.truthy(this.expr(s.c)) : () => true;
        const step = s.step ? this.expr(s.step).ev : undefined;
        this.inLoop++;
        const body = this.stmt(s.body) ?? (() => NORMAL);
        this.inLoop--;
        this.scopes.pop();
        const tick = this.tick();
        return (L) => {
          if (init) init(L);
          for (; c(L); step?.(L)) {
            tick();
            const r = body(L);
            if (r === BREAK) break;
            if (r === RETURN) return r;
          }
          return NORMAL;
        };
      }
      case 'switch':
        return this.switchStmt(s);
      case 'case':
      case 'default':
        return this.fail(`${s.k} hanya boleh ada di dalam switch.`, s.line);
      case 'break':
        if (!this.inLoop && !this.inSwitch) this.fail('break hanya boleh di dalam perulangan atau switch.', s.line);
        return () => BREAK;
      case 'continue':
        if (!this.inLoop) this.fail('continue hanya boleh di dalam perulangan.', s.line);
        return () => CONTINUE;
      case 'return':
        return this.returnStmt(s);
    }
  }

  private switchStmt(s: Stmt & { k: 'switch' }): Exec {
    const e = this.expr(s.e);
    if (e.t.k !== 'int' && e.t.k !== 'bool') this.fail('switch hanya untuk bilangan bulat atau char.', s.line, 'Untuk String, gunakan if (teks == "...").');
    const ev = e.ev;
    const labels = new Map<number, number>();
    let def = -1;
    const list: Exec[] = [];
    this.scopes.push(new Map());
    this.inSwitch++;
    for (const st of s.body) {
      if (st.k === 'case') {
        const v = this.konstNum(this.expr(st.v), 'Nilai case');
        if (labels.has(v)) this.fail(`case ${v} ditulis dua kali.`, st.line);
        labels.set(v, list.length);
      } else if (st.k === 'default') def = list.length;
      else {
        const x = this.stmt(st);
        if (x) list.push(x);
      }
    }
    this.inSwitch--;
    this.scopes.pop();
    return (L) => {
      const start = labels.get(ev(L) as number) ?? def;
      if (start < 0) return NORMAL;
      for (let i = start; i < list.length; i++) {
        const r = list[i](L);
        if (r === BREAK) return NORMAL;
        if (r) return r;
      }
      return NORMAL;
    };
  }

  private returnStmt(s: Stmt & { k: 'return' }): Exec {
    const f = this.fn!;
    const rt = this.rt;
    if (!s.e) {
      return () => {
        rt.ret = f.ret.k === 'void' ? undefined : this.zero(f.ret);
        return RETURN;
      };
    }
    if (f.ret.k === 'void') this.fail(`Fungsi void ${f.name}() tidak boleh mengembalikan nilai.`, s.line, `Ganti void dengan tipe nilainya, mis. int ${f.name}().`);
    const ev = this.conv(this.expr(s.e), f.ret);
    return (L) => {
      rt.ret = ev(L);
      return RETURN;
    };
  }

  // ---------- ekspresi ----------

  expr(e: Expr): CE {
    const line = e.line;
    switch (e.k) {
      case 'num':
        return { t: this.literalType(e), ev: () => e.v, konst: e.v, line };
      case 'str':
        return { t: CSTR, ev: () => e.v, konst: e.v, line };
      case 'char':
        return { t: CHAR, ev: () => e.v, konst: e.v, line };
      case 'id':
        return this.ident(e.name, line);
      case 'bin':
        return this.binExpr(e);
      case 'un':
        if (e.op === '&') {
          const a = this.expr(e.a);
          if (a.t.k !== 'obj') this.fail('Operator pointer "&" hanya didukung untuk objek, mis. &Wire.', line);
          return a;
        }
        return unary(this, e.op, this.expr(e.a), false, line);
      case 'post':
        return unary(this, e.op, this.expr(e.a), e.k === 'post', line);
      case 'assign':
        return this.assign(e);
      case 'cond': {
        const c = this.truthy(this.expr(e.c));
        const a = this.expr(e.a);
        const b = this.expr(e.b);
        let t: CType;
        if (isText(a.t) || isText(b.t)) t = a.t.k === 'String' || b.t.k === 'String' ? STRING : CSTR;
        else if (isNum(a.t) && isNum(b.t)) t = a.t.k === 'bool' && b.t.k === 'bool' ? BOOL : binaryType(this, a, b);
        else if (sameType(a.t, b.t)) t = a.t;
        else this.fail('Kedua pilihan pada ? : harus bertipe sama.', line);
        const av = this.conv(a, t);
        const bv = this.conv(b, t);
        return this.fold({ t, ev: (L) => (c(L) ? av(L) : bv(L)), line }, [this.expr(e.c), a, b]);
      }
      case 'call':
        return this.call(e);
      case 'member':
        return this.member(e);
      case 'index':
        return this.index(e);
      case 'cast': {
        const t = this.type(e.type);
        return this.castTo(t, this.expr(e.a), line);
      }
      case 'ctor':
        return this.ctor(e.type, e.args, line);
      case 'comma': {
        const a = this.expr(e.a).ev;
        const b = this.expr(e.b);
        return { t: b.t, ev: (L) => (a(L), b.ev(L)), line };
      }
      case 'init':
        return this.fail('Kurung kurawal { } hanya untuk nilai awal array.', line);
    }
  }

  private literalType(e: Expr & { k: 'num' }): CType {
    if (e.isFloat) return this.bt.doubleBits === 32 ? F32 : F64;
    const v = e.v;
    const ib = this.bt.intBits;
    const max = (bits: number, u: boolean) => (u ? 2 ** bits - 1 : 2 ** (bits - 1) - 1);
    const cands: CType[] = e.long ? [I(32), I(32, true), I(64), I(64, true)] : [I(ib), I(ib, true), I(32), I(32, true), I(64), I(64, true)];
    for (const c of cands) {
      if (c.k !== 'int') continue;
      if (e.unsigned && !c.u) continue;
      if (v <= max(c.bits, c.u)) return c;
    }
    return I(64, true);
  }

  private ident(name: string, line: number): CE {
    const sym = this.lookup(name);
    if (sym?.k === 'enum') return { t: I(this.bt.intBits), ev: () => sym.v, konst: sym.v, line };
    if (sym?.k === 'var') {
      const { slot, t } = sym;
      if (sym.global) {
        const G = this.G;
        return { t, ev: () => G[slot], set: (_L, v) => (G[slot] = v), konst: sym.konst, isConst: sym.isConst, line };
      }
      return { t, ev: (L) => L[slot], set: (L, v) => (L[slot] = v), isConst: sym.isConst, line };
    }
    const fn = this.funcs.get(name);
    if (fn && fn.params.every((p) => p.def)) {
      // Nama fungsi tanpa () = rujukan fungsi, mis. server.on("/", kirimHalaman).
      const callee = this.callUser(fn, [], line);
      return { t: FUNC_REF, ev: (L) => () => callee.ev(L), line };
    }
    if (fn || this.lib.functions.has(name)) this.fail(`${name} adalah fungsi; panggil dengan tanda kurung, mis. ${name}().`, line);
    const special = this.lib.ids.get(name);
    if (special) return special(line, this);
    return this.unknown(name, line);
  }

  private binExpr(e: Expr & { k: 'bin' }): CE {
    const a = this.expr(e.a);
    const b = this.expr(e.b);
    return this.fold(binary(this, e.op, a, b, e.line), [a, b]);
  }

  private assign(e: Expr & { k: 'assign' }): CE {
    const a = this.expr(e.a);
    if (!a.set) this.fail('Sisi kiri tanda = harus berupa variabel.', e.line);
    if (a.isConst) this.fail(`Nilai const tidak bisa diubah.`, e.line, 'Hapus kata const pada deklarasinya bila nilainya memang perlu berubah.');
    if (a.t.k === 'array') this.fail('Array tidak bisa diisi sekaligus dengan =.', e.line, 'Isi satu per satu, mis. nilai[0] = 5;');
    const set = a.set;
    let rhs: Ev;
    if (e.op === '=') rhs = this.conv(this.expr(e.b), a.t);
    else {
      const op = e.op.slice(0, -1);
      if (a.t.k === 'String' && op === '+') {
        const get = a.ev;
        const add = this.text(this.expr(e.b));
        rhs = (L) => (get(L) as string) + (add(L) as string);
      } else rhs = this.conv(binary(this, op, a, this.expr(e.b), e.line), a.t);
    }
    return {
      t: a.t,
      ev: (L) => {
        const v = rhs(L);
        set(L, v);
        return v;
      },
      line: e.line,
    };
  }

  castTo(t: CType, a: CE, line: number): CE {
    if (t.k === 'String') return { t, ev: this.text(a), line };
    if (isNum(t) && !isNum(a.t)) this.badConv(a.t, t, line);
    const ev = this.conv(a, t, line);
    return this.fold({ t, ev, line }, [a]);
  }

  private ctor(spec: TypeSpec, args: Expr[], line: number): CE {
    const t = this.type(spec);
    const as = args.map((x) => this.expr(x));
    if (t.k === 'String') return this.lib.functions.get('String')!(as, line, this);
    if (t.k === 'obj') {
      const cls = this.lib.classes.get(t.cls)!;
      if (cls.value) return { t, ev: cls.construct(as, line, this), line };
      this.fail(`Objek ${t.cls} harus dibuat sebagai variabel, mis. ${t.cls} nama;`, line);
    }
    if (as.length !== 1) this.fail(`${spec.base}(...) butuh tepat satu nilai.`, line);
    return this.castTo(t, as[0], line);
  }

  private call(e: Expr & { k: 'call' }): CE {
    const args = e.args.map((a) => this.expr(a));
    if (e.fn.k === 'member') {
      const self = this.expr(e.fn.obj);
      return this.method(self, e.fn.name, args, e.line);
    }
    if (e.fn.k !== 'id') this.fail('Yang dipanggil harus nama fungsi.', e.line);
    const name = e.fn.name;
    const local = this.lookup(name);
    if (local) this.fail(`"${name}" adalah variabel, bukan fungsi.`, e.line);
    const f = this.funcs.get(name);
    if (f) return this.callUser(f, args, e.line);
    const b = this.lib.functions.get(name);
    if (b) return b(args, e.line, this);
    return this.unknown(name, e.line);
  }

  private callUser(f: Fn, args: CE[], line: number): CE {
    const need = f.params.filter((p) => !p.def).length;
    if (args.length < need || args.length > f.params.length)
      this.fail(`${f.name}() butuh ${need === f.params.length ? need : `${need}–${f.params.length}`} nilai, tetapi diberi ${args.length}.`, line);
    f.used = true;
    const evs = f.params.map((p, i) => this.conv(i < args.length ? args[i] : this.expr(p.def!), p.t, line));
    const rt = this.rt;
    const zero = f.ret.k === 'void' ? undefined : this.zero(f.ret);
    return {
      t: f.ret,
      ev: (L) => {
        const L2: Frame = new Array(f.nLocals);
        for (let i = 0; i < evs.length; i++) L2[i] = evs[i](L);
        if (++rt.depth > rt.maxDepth) {
          rt.depth = 0;
          throw new RunError('Fungsi memanggil dirinya sendiri terlalu dalam (rekursi tanpa akhir?).', line);
        }
        try {
          return f.body!(L2) === RETURN ? rt.ret : zero;
        } finally {
          if (rt.depth > 0) rt.depth--;
        }
      },
      line,
    };
  }

  private method(self: CE, name: string, args: CE[], line: number): CE {
    if (self.t.k === 'String' || self.t.k === 'cstr') {
      const sm = this.lib.classes.get('String')!.methods;
      const m = Object.hasOwn(sm, name) ? sm[name] : undefined;
      if (!m || (self.t.k === 'cstr' && name !== 'length')) this.fail(`String tidak punya fungsi ${name}().`, line, self.t.k === 'cstr' ? 'Bungkus teks dengan String(...) agar bisa memakai fungsi String.' : '');
      return m(self, args, line, this);
    }
    if (self.t.k !== 'obj') this.fail(`Nilai bertipe ${typeName(self.t)} tidak punya fungsi ${name}().`, line);
    const cls = this.lib.classes.get(self.t.cls)!;
    const m = Object.hasOwn(cls.methods, name) ? cls.methods[name] : undefined;
    if (!m) this.fail(`${self.t.cls} tidak punya fungsi ${name}() di simulator.`, line, `Lihat daftar yang didukung di halaman dukungan simulator.`);
    return m(self, args, line, this);
  }

  private member(e: Expr & { k: 'member' }): CE {
    const self = this.expr(e.obj);
    if (self.t.k !== 'obj') this.fail(`Nilai bertipe ${typeName(self.t)} tidak punya anggota ${e.name}.`, e.line, `Bila ${e.name} adalah fungsi, tulis ${e.name}().`);
    const ft = this.lib.classes.get(self.t.cls)?.fields?.[e.name];
    if (!ft) {
      const ms = this.lib.classes.get(self.t.cls)?.methods;
      if (ms && Object.hasOwn(ms, e.name)) this.fail(`${e.name} adalah fungsi; tulis ${e.name}().`, e.line);
      this.fail(`${self.t.cls} tidak punya anggota ${e.name}.`, e.line);
    }
    const get = self.ev;
    const key = e.name;
    return {
      t: ft,
      ev: (L) => (get(L) as Record<string, unknown>)[key],
      set: (L, v) => ((get(L) as Record<string, unknown>)[key] = v),
      line: e.line,
    };
  }

  private index(e: Expr & { k: 'index' }): CE {
    const a = this.expr(e.a);
    const i = this.conv(this.expr(e.i), I(32));
    const line = e.line;
    if (isText(a.t)) {
      const get = a.ev;
      const set = a.set;
      return {
        t: CHAR,
        ev: (L) => {
          const s = get(L) as string;
          const k = i(L) as number;
          return k >= 0 && k < s.length ? s.charCodeAt(k) : 0;
        },
        set:
          set && a.t.k === 'String'
            ? (L, v) => {
                const s = get(L) as string;
                const k = i(L) as number;
                if (k >= 0 && k < s.length) set(L, s.slice(0, k) + String.fromCharCode((v as number) & 0xff) + s.slice(k + 1));
              }
            : undefined,
        line,
      };
    }
    if (a.t.k !== 'array') this.fail(`Tanda [ ] hanya untuk array atau String, bukan ${typeName(a.t)}.`, line);
    const get = a.ev;
    const of = a.t.of;
    const check = (arr: unknown[], k: number) => {
      if (k < 0 || k >= arr.length) throw new RunError(`Indeks ${k} di luar batas array (ukuran ${arr.length}, indeks 0–${arr.length - 1}).`, line);
    };
    return {
      t: of,
      ev: (L) => {
        const arr = get(L) as unknown[];
        const k = i(L) as number;
        check(arr, k);
        return arr[k];
      },
      set: (L, v) => {
        const arr = get(L) as unknown[];
        const k = i(L) as number;
        check(arr, k);
        arr[k] = v;
      },
      isConst: a.isConst,
      line,
    };
  }
}

/** Tipe hasil operasi aritmetika dua operand angka. */
export function binaryType(c: Compiler, a: CE, b: CE): CType {
  return usual(a.t, b.t, c.bt);
}

function seq(list: Exec[]): Exec {
  if (list.length === 0) return () => NORMAL;
  if (list.length === 1) return list[0];
  return (L) => {
    for (let i = 0; i < list.length; i++) {
      const r = list[i](L);
      if (r) return r;
    }
    return NORMAL;
  };
}

export { VOID, STRING, BOOL };
