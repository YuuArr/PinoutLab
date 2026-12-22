/** Tipe seperti ditulis di kode: nama dasar plus penanda. */
export interface TypeSpec {
  /** Nama dasar kanonis: int, long, short, char, float, double, bool, void, String, cstr, auto, nama class/enum. */
  base: string;
  unsigned: boolean;
  isConst: boolean;
  line: number;
}

export type Expr =
  | { k: 'num'; v: number; isFloat: boolean; unsigned: boolean; long: boolean; line: number }
  | { k: 'str'; v: string; line: number }
  | { k: 'char'; v: number; line: number }
  | { k: 'id'; name: string; line: number }
  | { k: 'bin'; op: string; a: Expr; b: Expr; line: number }
  | { k: 'un'; op: string; a: Expr; line: number }
  | { k: 'post'; op: string; a: Expr; line: number }
  | { k: 'assign'; op: string; a: Expr; b: Expr; line: number }
  | { k: 'cond'; c: Expr; a: Expr; b: Expr; line: number }
  | { k: 'call'; fn: Expr; args: Expr[]; line: number }
  | { k: 'member'; obj: Expr; name: string; line: number }
  | { k: 'index'; a: Expr; i: Expr; line: number }
  | { k: 'cast'; type: TypeSpec; a: Expr; line: number }
  | { k: 'ctor'; type: TypeSpec; args: Expr[]; line: number }
  | { k: 'comma'; a: Expr; b: Expr; line: number }
  | { k: 'init'; items: Expr[]; line: number };

export interface Declarator {
  name: string;
  /** Ukuran array per dimensi; null = [] (diisi dari init). */
  dims: (Expr | null)[];
  init?: Expr;
  ctorArgs?: Expr[];
  line: number;
}

export type Stmt =
  | { k: 'block'; body: Stmt[]; line: number }
  | { k: 'decl'; type: TypeSpec; isStatic: boolean; decls: Declarator[]; line: number }
  | { k: 'expr'; e: Expr; line: number }
  | { k: 'if'; c: Expr; t: Stmt; f?: Stmt; line: number }
  | { k: 'while'; c: Expr; body: Stmt; line: number }
  | { k: 'do'; body: Stmt; c: Expr; line: number }
  | { k: 'for'; init?: Stmt; c?: Expr; step?: Expr; body: Stmt; line: number }
  | { k: 'switch'; e: Expr; body: Stmt[]; line: number }
  | { k: 'case'; v: Expr; line: number }
  | { k: 'default'; line: number }
  | { k: 'break'; line: number }
  | { k: 'continue'; line: number }
  | { k: 'return'; e?: Expr; line: number }
  | { k: 'empty'; line: number };

export interface Param {
  type: TypeSpec;
  name: string;
  array: boolean;
  def?: Expr;
}

export type Top =
  | { k: 'func'; ret: TypeSpec; name: string; params: Param[]; body?: Stmt & { k: 'block' }; line: number }
  | (Stmt & { k: 'decl' })
  | { k: 'enum'; name?: string; items: { name: string; v?: Expr; line: number }[]; line: number };
