// Parser C/Arduino (subset) → AST.
import type { Declarator, Expr, Param, Stmt, Top, TypeSpec } from './ast';
import { SourceError } from './errors';
import type { Tok } from './lexer';

const PRIMS = new Set(['void', 'bool', 'boolean', 'char', 'short', 'int', 'long', 'float', 'double', 'byte', 'word', 'size_t', 'String', 'auto',
  'int8_t', 'uint8_t', 'int16_t', 'uint16_t', 'int32_t', 'uint32_t', 'int64_t', 'uint64_t', 'unsigned', 'signed']);
const QUALS = new Set(['const', 'volatile', 'static', 'inline', 'unsigned', 'signed', 'extern', 'register', 'constexpr']);

const UNSUPPORTED: Record<string, [string, string]> = {
  class: ['Membuat class sendiri belum didukung oleh penerjemah di browser.', 'Gunakan variabel dan fungsi biasa.'],
  struct: ['struct belum didukung oleh penerjemah di browser.', 'Gunakan beberapa variabel atau array terpisah.'],
  union: ['union belum didukung oleh penerjemah di browser.', ''],
  template: ['template belum didukung oleh penerjemah di browser.', ''],
  typedef: ['typedef belum didukung oleh penerjemah di browser.', 'Tulis nama tipe aslinya langsung.'],
  namespace: ['namespace belum didukung oleh penerjemah di browser.', ''],
  using: ['using belum didukung oleh penerjemah di browser.', ''],
  goto: ['goto belum didukung.', 'Gunakan perulangan (while/for) dan break.'],
  new: ['new (memori dinamis) belum didukung.', 'Gunakan variabel atau array biasa.'],
  delete: ['delete (memori dinamis) belum didukung.', ''],
  operator: ['Operator overloading belum didukung.', ''],
  virtual: ['virtual belum didukung.', ''],
  try: ['try/catch belum didukung di Arduino.', ''],
  throw: ['throw belum didukung di Arduino.', ''],
  asm: ['Assembly (asm) tidak didukung.', ''],
  sizeof: ['sizeof belum didukung oleh penerjemah di browser.', 'Tulis ukuran array sebagai konstanta, mis. const int N = 5;'],
};

const BIN_PREC: Record<string, number> = {
  '*': 10, '/': 10, '%': 10, '+': 9, '-': 9, '<<': 8, '>>': 8, '<': 7, '<=': 7, '>': 7, '>=': 7,
  '==': 6, '!=': 6, '&': 5, '^': 4, '|': 3, '&&': 2, '||': 1,
};
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);

export class Parser {
  private i = 0;
  private readonly typeNames: Set<string>;

  constructor(
    private readonly toks: Tok[],
    classNames: Iterable<string>,
  ) {
    this.typeNames = new Set([...PRIMS, ...classNames]);
  }

  private get t(): Tok {
    return this.toks[this.i];
  }
  private peek(n = 1): Tok {
    return this.toks[Math.min(this.i + n, this.toks.length - 1)];
  }
  private is(v: string, tok = this.t): boolean {
    return (tok.k === 'op' || tok.k === 'id') && tok.v === v;
  }
  private next(): Tok {
    const t = this.t;
    if (t.k !== 'eof') this.i++;
    return t;
  }
  private prevLine(): number {
    return this.toks[Math.max(0, this.i - 1)].line;
  }
  private fail(msg: string, line = this.t.line, hint = ''): never {
    throw new SourceError(msg, line, hint);
  }
  private desc(t: Tok): string {
    return t.k === 'eof' ? 'akhir kode' : t.k === 'str' ? 'teks' : `"${t.v}"`;
  }
  private expect(v: string): Tok {
    if (this.is(v)) return this.next();
    if (v === ';') this.fail('Kurang tanda titik koma (;) di akhir baris ini.', this.prevLine(), 'Setiap pernyataan di C/C++ diakhiri dengan ;');
    if (v === ')' || v === ']' || v === '}') this.fail(`Kurang tanda penutup "${v}" sebelum ${this.desc(this.t)}.`, this.t.k === 'eof' ? this.prevLine() : this.t.line, 'Periksa pasangan kurung buka dan tutup.');
    return this.fail(`Seharusnya ada "${v}" sebelum ${this.desc(this.t)}.`);
  }
  private ident(what: string): Tok {
    if (this.t.k !== 'id') this.fail(`Seharusnya ada nama ${what} di sini, bukan ${this.desc(this.t)}.`);
    this.checkKeyword(this.t);
    return this.next();
  }
  private checkKeyword(t: Tok): void {
    const u = Object.hasOwn(UNSUPPORTED, t.v) ? UNSUPPORTED[t.v] : undefined;
    if (t.k === 'id' && u) this.fail(u[0], t.line, u[1]);
  }

  addType(name: string): void {
    this.typeNames.add(name);
  }

  /** Apakah token sekarang memulai deklarasi (tipe atau qualifier). */
  private startsType(at = this.i): boolean {
    const t = this.toks[at];
    return t.k === 'id' && (this.typeNames.has(t.v) || QUALS.has(t.v));
  }

  parseProgram(): Top[] {
    const out: Top[] = [];
    while (this.t.k !== 'eof') {
      if (this.is(';')) {
        this.next();
        continue;
      }
      this.checkKeyword(this.t);
      if (this.is('enum')) {
        out.push(this.parseEnum());
        continue;
      }
      if (!this.startsType()) {
        if (this.t.k === 'id' && this.is('(', this.peek())) this.fail(`Fungsi "${this.t.v}" butuh tipe kembalian di depannya, mis. void ${this.t.v}() { ... }.`);
        if (this.t.k === 'id') this.fail(`Tipe "${this.t.v}" belum dikenal.`, this.t.line, 'Periksa ejaan, atau #include library-nya bila ada di daftar yang didukung.');
        this.fail(`${this.desc(this.t)} tidak boleh ada di luar fungsi.`, this.t.line, 'Perintah harus ditulis di dalam setup(), loop(), atau fungsi lain.');
      }
      const { type, isStatic } = this.parseType();
      const name = this.ident('variabel atau fungsi');
      if (this.is('(') && !this.looksLikeCtor()) {
        out.push(this.parseFunc(type, name));
        continue;
      }
      out.push(this.finishDecl(type, isStatic, name));
    }
    return out;
  }

  /** `Servo s(9);` vs fungsi: untuk tipe class, '(' berisi ekspresi berarti konstruktor. */
  private looksLikeCtor(): boolean {
    const p = this.peek();
    return !this.startsType(this.i + 1) && !this.is(')', p);
  }

  private parseEnum(): Top {
    const line = this.next().line;
    if (this.is('class')) this.fail('enum class belum didukung.', line, 'Gunakan enum biasa.');
    let name: string | undefined;
    if (this.t.k === 'id') {
      name = this.next().v;
      this.addType(name);
    }
    this.expect('{');
    const items: { name: string; v?: Expr; line: number }[] = [];
    while (!this.is('}')) {
      const t = this.ident('anggota enum');
      let v: Expr | undefined;
      if (this.is('=')) {
        this.next();
        v = this.parseAssign();
      }
      items.push({ name: t.v, v, line: t.line });
      if (!this.is(',')) break;
      this.next();
    }
    this.expect('}');
    this.expect(';');
    return { k: 'enum', name, items, line };
  }

  parseType(): { type: TypeSpec; isStatic: boolean } {
    const line = this.t.line;
    let isConst = false;
    let isStatic = false;
    let unsigned = false;
    let signed = false;
    const words: string[] = [];
    for (;;) {
      const t = this.t;
      if (t.k !== 'id') break;
      if (t.v === 'const' || t.v === 'constexpr') isConst = true;
      else if (t.v === 'static') isStatic = true;
      else if (t.v === 'unsigned') unsigned = true;
      else if (t.v === 'signed') signed = true;
      else if (QUALS.has(t.v)) {
        /* volatile, inline, extern, register: diabaikan */
      } else if (this.typeNames.has(t.v) && (words.length === 0 || ['long', 'short', 'int', 'char', 'double'].includes(t.v) && words.every((x) => ['long', 'short', 'int'].includes(x)))) words.push(t.v);
      else break;
      this.next();
    }
    if (this.is('const')) {
      this.next();
      isConst = true;
    }
    let base = words.length === 0 ? (unsigned || signed ? 'int' : '') : canon(words);
    if (!base) this.fail('Tipe data belum ditulis.', line);
    if (this.is('&')) this.fail('Parameter atau variabel referensi (&) belum didukung.', this.t.line, 'Kembalikan nilai dengan return, atau pakai variabel global.');
    if (this.is('*')) {
      this.next();
      if (base !== 'char') this.fail('Pointer (*) belum didukung oleh penerjemah di browser.', line, 'Gunakan variabel, array, atau String.');
      if (this.is('const')) this.next();
      if (this.is('*')) this.fail('Pointer ke pointer belum didukung.', line);
      base = 'cstr';
    }
    return { type: { base, unsigned, isConst, line }, isStatic };
  }

  private parseFunc(ret: TypeSpec, name: Tok): Top {
    this.expect('(');
    const params: Param[] = [];
    if (this.is('void') && this.is(')', this.peek())) this.next();
    while (!this.is(')')) {
      if (!this.startsType()) this.fail(`Parameter fungsi butuh tipe, mis. (int ${this.t.k === 'id' ? this.t.v : 'nilai'}).`);
      const { type } = this.parseType();
      const pname = this.t.k === 'id' ? this.next().v : `_p${params.length}`;
      let array = false;
      if (this.is('[')) {
        this.next();
        if (!this.is(']')) this.parseAssign();
        this.expect(']');
        array = true;
      }
      let def: Expr | undefined;
      if (this.is('=')) {
        this.next();
        def = this.parseAssign();
      }
      params.push({ type, name: pname, array, def });
      if (!this.is(',')) break;
      this.next();
    }
    this.expect(')');
    if (this.is(';')) {
      this.next();
      return { k: 'func', ret, name: name.v, params, line: name.line };
    }
    if (!this.is('{')) this.fail(`Isi fungsi ${name.v} harus diawali "{".`, this.t.line);
    const body = this.parseBlock();
    return { k: 'func', ret, name: name.v, params, body, line: name.line };
  }

  private finishDecl(type: TypeSpec, isStatic: boolean, first: Tok): Stmt & { k: 'decl' } {
    const decls: Declarator[] = [this.declarator(first)];
    while (this.is(',')) {
      this.next();
      if (this.is('*')) {
        this.next();
        if (type.base !== 'char' && type.base !== 'cstr') this.fail('Pointer (*) belum didukung.', this.t.line);
      }
      decls.push(this.declarator(this.ident('variabel')));
    }
    this.expect(';');
    return { k: 'decl', type, isStatic, decls, line: type.line };
  }

  private declarator(name: Tok): Declarator {
    const dims: (Expr | null)[] = [];
    while (this.is('[')) {
      this.next();
      dims.push(this.is(']') ? null : this.parseAssign());
      this.expect(']');
    }
    const d: Declarator = { name: name.v, dims, line: name.line };
    if (this.is('=')) {
      this.next();
      d.init = this.is('{') ? this.parseInitList() : this.parseAssign();
    } else if (this.is('(')) {
      this.next();
      d.ctorArgs = this.parseArgs();
    } else if (this.is('{')) {
      d.init = this.parseInitList();
    }
    return d;
  }

  private parseInitList(): Expr {
    const line = this.expect('{').line;
    const items: Expr[] = [];
    while (!this.is('}')) {
      items.push(this.is('{') ? this.parseInitList() : this.parseAssign());
      if (!this.is(',')) break;
      this.next();
    }
    this.expect('}');
    return { k: 'init', items, line };
  }

  private parseArgs(): Expr[] {
    const args: Expr[] = [];
    while (!this.is(')')) {
      args.push(this.parseAssign());
      if (!this.is(',')) break;
      this.next();
    }
    this.expect(')');
    return args;
  }

  parseBlock(): Stmt & { k: 'block' } {
    const line = this.expect('{').line;
    const body: Stmt[] = [];
    while (!this.is('}')) {
      if (this.t.k === 'eof') this.fail('Kurang kurung kurawal penutup "}".', this.prevLine(), `Blok yang dibuka di baris ${line} belum ditutup.`);
      body.push(this.parseStmt());
    }
    this.next();
    return { k: 'block', body, line };
  }

  parseStmt(): Stmt {
    const t = this.t;
    const line = t.line;
    this.checkKeyword(t);
    if (this.is('{')) return this.parseBlock();
    if (this.is(';')) {
      this.next();
      return { k: 'empty', line };
    }
    if (t.k === 'id') {
      switch (t.v) {
        case 'if': {
          this.next();
          const c = this.parenExpr();
          const then = this.parseStmt();
          let f: Stmt | undefined;
          if (this.is('else')) {
            this.next();
            f = this.parseStmt();
          }
          return { k: 'if', c, t: then, f, line };
        }
        case 'while': {
          this.next();
          const c = this.parenExpr();
          return { k: 'while', c, body: this.parseStmt(), line };
        }
        case 'do': {
          this.next();
          const body = this.parseStmt();
          if (!this.is('while')) this.fail('do { ... } harus diikuti while (...);', this.t.line);
          this.next();
          const c = this.parenExpr();
          this.expect(';');
          return { k: 'do', body, c, line };
        }
        case 'for': {
          this.next();
          this.expect('(');
          let init: Stmt | undefined;
          if (this.is(';')) this.next();
          else if (this.startsType()) {
            const { type, isStatic } = this.parseType();
            init = this.finishDecl(type, isStatic, this.ident('variabel'));
          } else {
            init = { k: 'expr', e: this.parseExpr(), line };
            this.expect(';');
          }
          const c = this.is(';') ? undefined : this.parseExpr();
          this.expect(';');
          const step = this.is(')') ? undefined : this.parseExpr();
          this.expect(')');
          return { k: 'for', init, c, step, body: this.parseStmt(), line };
        }
        case 'switch': {
          this.next();
          const e = this.parenExpr();
          const block = this.parseBlock();
          return { k: 'switch', e, body: block.body, line };
        }
        case 'case': {
          this.next();
          const v = this.parseCond();
          this.expect(':');
          return { k: 'case', v, line };
        }
        case 'default':
          this.next();
          this.expect(':');
          return { k: 'default', line };
        case 'break':
          this.next();
          this.expect(';');
          return { k: 'break', line };
        case 'continue':
          this.next();
          this.expect(';');
          return { k: 'continue', line };
        case 'return': {
          this.next();
          const e = this.is(';') ? undefined : this.parseExpr();
          this.expect(';');
          return { k: 'return', e, line };
        }
        case 'else':
          this.fail('else tanpa if sebelumnya.', line, 'Periksa tanda kurung kurawal di sekitar if.');
      }
      if (this.is('enum')) this.fail('enum harus ditulis di luar fungsi.', line);
      // `Tipe nama ...` = deklarasi; `Tipe(...)` = konstruktor/cast dalam ekspresi.
      if (this.startsType() && !(this.typeNames.has(t.v) && this.is('(', this.peek()))) {
        const { type, isStatic } = this.parseType();
        const name = this.ident('variabel');
        if (this.is('(') && !this.looksLikeCtor()) this.fail('Fungsi tidak boleh dibuat di dalam fungsi lain.', line, 'Pindahkan fungsi ini ke luar, setelah kurung kurawal penutup fungsi sebelumnya.');
        return this.finishDecl(type, isStatic, name);
      }
    }
    const e = this.parseExpr();
    this.expect(';');
    return { k: 'expr', e, line };
  }

  private parenExpr(): Expr {
    this.expect('(');
    const e = this.parseExpr();
    this.expect(')');
    return e;
  }

  parseExpr(): Expr {
    let e = this.parseAssign();
    while (this.is(',')) {
      const line = this.next().line;
      e = { k: 'comma', a: e, b: this.parseAssign(), line };
    }
    return e;
  }

  parseAssign(): Expr {
    const a = this.parseCond();
    if (this.t.k === 'op' && ASSIGN.has(this.t.v)) {
      const op = this.next();
      return { k: 'assign', op: op.v, a, b: this.parseAssign(), line: op.line };
    }
    return a;
  }

  private parseCond(): Expr {
    const c = this.parseBin(1);
    if (!this.is('?')) return c;
    const line = this.next().line;
    const a = this.parseAssign();
    this.expect(':');
    return { k: 'cond', c, a, b: this.parseAssign(), line };
  }

  private parseBin(min: number): Expr {
    let a = this.parseUnary();
    for (;;) {
      const t = this.t;
      const p = t.k === 'op' ? BIN_PREC[t.v] : undefined;
      if (p === undefined || p < min) return a;
      this.next();
      const b = this.parseBin(p + 1);
      a = { k: 'bin', op: t.v, a, b, line: t.line };
    }
  }

  private parseUnary(): Expr {
    const t = this.t;
    if (t.k === 'op' && ['-', '+', '!', '~', '++', '--'].includes(t.v)) {
      this.next();
      return { k: 'un', op: t.v, a: this.parseUnary(), line: t.line };
    }
    // &objek (mis. &Wire) diterima: penerjemah memperlakukan alamat objek sama dengan objeknya.
    if (t.k === 'op' && t.v === '&' && this.toks[this.i + 1]?.k === 'id') {
      this.next();
      return { k: 'un', op: '&', a: this.parseUnary(), line: t.line };
    }
    if (t.k === 'op' && (t.v === '*' || t.v === '&')) this.fail(`Operator pointer "${t.v}" belum didukung oleh penerjemah di browser.`, t.line);
    // (tipe) ekspresi
    if (this.is('(') && this.startsType(this.i + 1)) {
      this.next();
      const { type } = this.parseType();
      this.expect(')');
      return { k: 'cast', type, a: this.parseUnary(), line: t.line };
    }
    return this.parsePostfix(this.parsePrimary());
  }

  private parsePostfix(e: Expr): Expr {
    for (;;) {
      const t = this.t;
      if (this.is('(')) {
        this.next();
        e = { k: 'call', fn: e, args: this.parseArgs(), line: t.line };
      } else if (this.is('.')) {
        this.next();
        e = { k: 'member', obj: e, name: this.ident('anggota').v, line: t.line };
      } else if (this.is('[')) {
        this.next();
        const i = this.parseExpr();
        this.expect(']');
        e = { k: 'index', a: e, i, line: t.line };
      } else if (this.is('++') || this.is('--')) {
        this.next();
        e = { k: 'post', op: t.v, a: e, line: t.line };
      } else if (this.is('->')) {
        this.fail('Operator -> (pointer) belum didukung.', t.line, 'Gunakan titik (.) untuk objek biasa.');
      } else return e;
    }
  }

  private parsePrimary(): Expr {
    const t = this.next();
    switch (t.k) {
      case 'num':
        return { k: 'num', v: t.n!, isFloat: !!t.isFloat, unsigned: !!t.unsigned, long: !!t.long, line: t.line };
      case 'str':
        return { k: 'str', v: t.v, line: t.line };
      case 'char':
        return { k: 'char', v: t.n!, line: t.line };
      case 'id': {
        this.checkKeyword(t);
        if (this.typeNames.has(t.v) && this.is('(')) {
          this.i--;
          const { type } = this.parseType();
          this.expect('(');
          return { k: 'ctor', type, args: this.parseArgs(), line: t.line };
        }
        return { k: 'id', name: t.v, line: t.line };
      }
      case 'op':
        if (t.v === '(') {
          const e = this.parseExpr();
          this.expect(')');
          return e;
        }
        return this.fail(t.v === ')' ? 'Tanda kurung tutup ")" kelebihan atau nilai di depannya hilang.' : `Tanda "${t.v}" tidak diharapkan di sini.`, t.line);
      default:
        return this.fail('Kode berakhir sebelum pernyataan selesai.', this.prevLine(), 'Periksa kurung kurawal dan titik koma di bagian akhir.');
    }
  }
}

/** Gabungan kata tipe → nama kanonis. */
function canon(words: string[]): string {
  const w = words.join(' ');
  if (w === 'long long' || w === 'long long int') return 'llong';
  if (w === 'long int' || w === 'long') return 'long';
  if (w === 'short int' || w === 'short') return 'short';
  if (w === 'long double') return 'double';
  if (words.length > 1 && words[words.length - 1] === 'int') return canon(words.slice(0, -1));
  return words[0];
}
