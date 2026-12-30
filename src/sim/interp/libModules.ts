// Class untuk modul: Wire (I2C), LiquidCrystal_I2C, DHT, Keypad. Perilakunya sama dengan pustaka C++
// di compiler/arduino-libs/Rangkai, supaya hasil penerjemah dan hasil kompilasi sama.
import type { CompileBoard } from '../boards';
import type { CE, ClassDef, Compiler, Frame } from './compile';
import { PIN_MODES } from './hal';
import { arity, ce, printText } from './libClasses';
import { BOOL, CHAR, F32, I, VOID, isText, type CType } from './types';

const num = (c: Compiler, e: CE, t: CType = I(32)) => c.conv(e, t) as (L: Frame) => number;
const I2C_NACK_ADDR = 2;
const I2C_BUFFER = 32;

interface WireState {
  addr: number;
  buf: number[];
  rx: number[];
}

export function wireClass(): ClassDef {
  const st = (e: CE) => (L: Frame) => {
    const o = e.ev(L) as Partial<WireState>;
    o.buf ??= [];
    o.rx ??= [];
    o.addr ??= 0;
    return o as WireState;
  };
  const noop = (name: string, max: number): ClassDef['methods'][string] => (_e, args, line, c) => {
    arity(c, name, args, 0, max, line);
    return ce(VOID, () => undefined, line);
  };
  return {
    construct: () => () => ({ addr: 0, buf: [], rx: [] }) satisfies WireState,
    methods: {
      begin: noop('begin', 3),
      setClock: noop('setClock', 1),
      beginTransmission: (e, args, line, c) => {
        arity(c, 'beginTransmission', args, 1, 1, line);
        const g = st(e);
        const a = num(c, args[0]);
        return ce(VOID, (L) => {
          const w = g(L);
          w.addr = a(L) & 0x7f;
          w.buf = [];
        }, line);
      },
      write: (e, args, line, c) => {
        arity(c, 'write', args, 1, 1, line);
        const g = st(e);
        const v = num(c, args[0]);
        return ce(I(32), (L) => {
          const w = g(L);
          if (w.buf.length >= I2C_BUFFER) return 0;
          w.buf.push(v(L) & 0xff);
          return 1;
        }, line);
      },
      endTransmission: (e, args, line, c) => {
        arity(c, 'endTransmission', args, 0, 1, line);
        const g = st(e);
        const rt = c.rt;
        return ce(I(8, true), (L) => {
          const w = g(L);
          return rt.hal!.i2cWrite(w.addr, w.buf) ? 0 : I2C_NACK_ADDR;
        }, line);
      },
      requestFrom: (e, args, line, c) => {
        arity(c, 'requestFrom', args, 2, 3, line);
        const g = st(e);
        const [a, n] = args.slice(0, 2).map((x) => num(c, x));
        const rt = c.rt;
        return ce(I(8, true), (L) => {
          const w = g(L);
          w.rx = rt.hal!.i2cRead(a(L) & 0x7f, Math.max(0, Math.min(I2C_BUFFER, n(L)))) ?? [];
          return w.rx.length;
        }, line);
      },
      available: (e, args, line, c) => {
        arity(c, 'available', args, 0, 0, line);
        const g = st(e);
        return ce(I(32), (L) => g(L).rx.length, line);
      },
      read: (e, args, line, c) => {
        arity(c, 'read', args, 0, 0, line);
        const g = st(e);
        return ce(I(32), (L) => g(L).rx.shift() ?? -1, line);
      },
    },
  };
}

// ---- LCD HD44780 lewat PCF8574
const RS = 0x01;
const EN = 0x04;
const BACKLIGHT = 0x08;
const ROW_OFFSETS = [0x00, 0x40, 0x14, 0x54];

interface LcdState {
  addr: number;
  cols: number;
  rows: number;
  bl: number;
  ctrl: number;
  mode: number;
}

export function lcdClass(): ClassDef {
  type Hal = NonNullable<Compiler['rt']['hal']>;
  const nibble = (hal: Hal, s: LcdState, v: number) => {
    // Sama dengan LiquidCrystal_I2C::write4bits: tiga transaksi (data, E naik, E turun);
    // LCD mengunci data saat E turun.
    hal.i2cWrite(s.addr, [v | s.bl]);
    hal.i2cWrite(s.addr, [v | EN | s.bl]);
    hal.sleepUs(1);
    hal.i2cWrite(s.addr, [(v & ~EN) | s.bl]);
    hal.sleepUs(50);
  };
  const send = (hal: Hal, s: LcdState, v: number, mode: number) => {
    nibble(hal, s, (v & 0xf0) | mode);
    nibble(hal, s, ((v << 4) & 0xf0) | mode);
  };
  const command = (hal: Hal, s: LcdState, v: number) => send(hal, s, v, 0);
  const begin = (hal: Hal, s: LcdState) => {
    // Sama dengan LiquidCrystal_I2C::begin: tunggu 50 ms, nyalakan backlight, tunggu 1 detik.
    hal.sleepUs(50_000);
    hal.i2cWrite(s.addr, [s.bl]);
    hal.sleepUs(1_000_000);
    for (const [v, wait] of [[0x30, 4500], [0x30, 4500], [0x30, 150], [0x20, 0]] as const) {
      nibble(hal, s, v);
      hal.sleepUs(wait);
    }
    command(hal, s, 0x20 | (s.rows > 1 ? 0x08 : 0));
    s.ctrl = 0x04;
    command(hal, s, 0x08 | s.ctrl);
    command(hal, s, 0x01);
    hal.sleepUs(2000);
    s.mode = 0x02;
    command(hal, s, 0x04 | s.mode);
    command(hal, s, 0x02);
    hal.sleepUs(2000);
  };
  type Op = (hal: Hal, s: LcdState) => void;
  const simple = (name: string, op: Op): ClassDef['methods'][string] => (e, args, line, c) => {
    arity(c, name, args, 0, 0, line);
    const rt = c.rt;
    return ce(VOID, (L) => op(rt.hal!, e.ev(L) as LcdState), line);
  };
  const ctrl = (on: boolean, bit: number): Op => (hal, s) => {
    s.ctrl = on ? s.ctrl | bit : s.ctrl & ~bit;
    command(hal, s, 0x08 | s.ctrl);
  };
  const entry = (on: boolean, bit: number): Op => (hal, s) => {
    s.mode = on ? s.mode | bit : s.mode & ~bit;
    command(hal, s, 0x04 | s.mode);
  };
  const writeText = (name: string, nl: boolean): ClassDef['methods'][string] => (e, args, line, c) => {
    const text = args.length ? printText(c, args, line, name) : () => '';
    const rt = c.rt;
    return ce(I(32), (L) => {
      const s = e.ev(L) as LcdState;
      const t = text(L) + (nl ? '\r\n' : '');
      for (const ch of t) send(rt.hal!, s, ch === '°' ? 0xdf : ch.charCodeAt(0) & 0xff, RS);
      return t.length;
    }, line);
  };
  return {
    construct: (args, line, c) => {
      arity(c, 'LiquidCrystal_I2C', args, 3, 3, line);
      const [a, w, h] = args.map((x) => num(c, x));
      return (L) => ({ addr: a(L) & 0x7f, cols: w(L), rows: h(L), bl: BACKLIGHT, ctrl: 0, mode: 0 }) satisfies LcdState;
    },
    methods: {
      init: simple('init', begin),
      begin: (e, args, line, c) => {
        arity(c, 'begin', args, 0, 3, line);
        const dims = args.slice(0, 2).map((x) => num(c, x));
        const rt = c.rt;
        return ce(VOID, (L) => {
          const s = e.ev(L) as LcdState;
          if (dims[0]) s.cols = dims[0](L);
          if (dims[1]) s.rows = dims[1](L);
          begin(rt.hal!, s);
        }, line);
      },
      clear: simple('clear', (hal, s) => {
        command(hal, s, 0x01);
        hal.sleepUs(2000);
      }),
      home: simple('home', (hal, s) => {
        command(hal, s, 0x02);
        hal.sleepUs(2000);
      }),
      setCursor: (e, args, line, c) => {
        arity(c, 'setCursor', args, 2, 2, line);
        const [col, row] = args.map((x) => num(c, x));
        const rt = c.rt;
        return ce(VOID, (L) => {
          const s = e.ev(L) as LcdState;
          const r = Math.min(Math.max(0, row(L)), s.rows - 1);
          command(rt.hal!, s, 0x80 | ((col(L) + ROW_OFFSETS[r & 3]) & 0x7f));
        }, line);
      },
      display: simple('display', ctrl(true, 0x04)),
      noDisplay: simple('noDisplay', ctrl(false, 0x04)),
      cursor: simple('cursor', ctrl(true, 0x02)),
      noCursor: simple('noCursor', ctrl(false, 0x02)),
      blink: simple('blink', ctrl(true, 0x01)),
      noBlink: simple('noBlink', ctrl(false, 0x01)),
      scrollDisplayLeft: simple('scrollDisplayLeft', (hal, s) => command(hal, s, 0x18)),
      scrollDisplayRight: simple('scrollDisplayRight', (hal, s) => command(hal, s, 0x1c)),
      leftToRight: simple('leftToRight', entry(true, 0x02)),
      rightToLeft: simple('rightToLeft', entry(false, 0x02)),
      autoscroll: simple('autoscroll', entry(true, 0x01)),
      noAutoscroll: simple('noAutoscroll', entry(false, 0x01)),
      backlight: simple('backlight', (hal, s) => {
        s.bl = BACKLIGHT;
        hal.i2cWrite(s.addr, [s.bl]);
      }),
      noBacklight: simple('noBacklight', (hal, s) => {
        s.bl = 0;
        hal.i2cWrite(s.addr, [0]);
      }),
      createChar: (e, args, line, c) => {
        arity(c, 'createChar', args, 2, 2, line);
        const loc = num(c, args[0]);
        if (args[1].t.k !== 'array') c.fail('createChar(nomor, pola) butuh array 8 baris, mis. byte hati[8] = {...};', line);
        const map = args[1].ev as (L: Frame) => number[];
        const rt = c.rt;
        return ce(VOID, (L) => {
          const s = e.ev(L) as LcdState;
          const hal = rt.hal!;
          command(hal, s, 0x40 | ((loc(L) & 7) << 3));
          for (const row of map(L).slice(0, 8)) send(hal, s, row & 0xff, RS);
        }, line);
      },
      print: writeText('print', false),
      println: writeText('println', true),
      write: (e, args, line, c) => {
        arity(c, 'write', args, 1, 1, line);
        if (isText(args[0].t)) return writeText('write', false)(e, args, line, c);
        const v = num(c, args[0]);
        const rt = c.rt;
        return ce(I(32), (L) => {
          send(rt.hal!, e.ev(L) as LcdState, v(L) & 0xff, RS);
          return 1;
        }, line);
      },
    },
  };
}

// ---- DHT
interface DhtState {
  pin: number;
  type: number;
}
const DHT11 = 11;

export function dhtClass(): ClassDef {
  const read = (field: 0 | 1): ClassDef['methods'][string] => (e, args, line, c) => {
    arity(c, field ? 'readHumidity' : 'readTemperature', args, 0, field ? 1 : 2, line);
    const fahrenheit = field === 0 && args[0] ? num(c, args[0]) : () => 0;
    const rt = c.rt;
    return ce(F32, (L) => {
      const s = e.ev(L) as DhtState;
      let v = rt.hal!.dhtRead(s.pin, field);
      if (s.type === DHT11 && !Number.isNaN(v)) v = Math.round(v);
      if (fahrenheit(L)) v = v * 1.8 + 32;
      return Math.fround(v);
    }, line);
  };
  return {
    construct: (args, line, c) => {
      arity(c, 'DHT', args, 2, 3, line);
      const [p, t] = args.map((x) => num(c, x));
      return (L) => ({ pin: p(L), type: t(L) }) satisfies DhtState;
    },
    methods: {
      begin: (_e, args, line, c) => {
        arity(c, 'begin', args, 0, 1, line);
        return ce(VOID, () => undefined, line);
      },
      readTemperature: read(0),
      readHumidity: read(1),
      convertCtoF: (_e, args, line, c) => {
        arity(c, 'convertCtoF', args, 1, 1, line);
        const v = num(c, args[0], F32);
        return ce(F32, (L) => Math.fround(v(L) * 1.8 + 32), line);
      },
      computeHeatIndex: (_e, args, line, c) => {
        arity(c, 'computeHeatIndex', args, 2, 3, line);
        const [t, h] = args.slice(0, 2).map((x) => num(c, x, F32));
        const isF = args[2] ? num(c, args[2]) : () => 1;
        return ce(F32, (L) => Math.fround(heatIndex(t(L), h(L), !!isF(L))), line);
      },
    },
  };
}

function heatIndex(temperature: number, h: number, isF: boolean): number {
  const t = isF ? temperature : temperature * 1.8 + 32;
  let hi = 0.5 * (t + 61 + (t - 68) * 1.2 + h * 0.094);
  if (hi > 79) {
    hi = -42.379 + 2.04901523 * t + 10.14333127 * h - 0.22475541 * t * h - 0.00683783 * t * t - 0.05481717 * h * h +
      0.00122874 * t * t * h + 0.00085282 * t * h * h - 0.00000199 * t * t * h * h;
  }
  return isF ? hi : (hi - 32) * 0.55555;
}

// ---- Keypad matriks
interface KeypadState {
  keys: number[];
  rows: number[];
  cols: number[];
  current: number;
  lastScan: number;
  begun: boolean;
}
const KEYPAD_DEBOUNCE_US = 10_000;
const KEY_WAIT_US = 1000;

export function keypadClass(board: CompileBoard): ClassDef {
  const modes = PIN_MODES[board];
  type Hal = NonNullable<Compiler['rt']['hal']>;
  const scan = (hal: Hal, s: KeypadState): number => {
    if (!s.begun) {
      for (const r of s.rows) hal.pinMode(r, modes.INPUT_PULLUP);
      s.begun = true;
    }
    let found = 0;
    s.cols.forEach((col, ci) => {
      hal.pinMode(col, modes.OUTPUT);
      hal.digitalWrite(col, 0);
      s.rows.forEach((row, ri) => {
        if (!found && hal.digitalRead(row) === 0) found = s.keys[ri * s.cols.length + ci] ?? 0;
      });
      hal.digitalWrite(col, 1);
      hal.pinMode(col, modes.INPUT);
    });
    return found;
  };
  const getKey = (hal: Hal, s: KeypadState): number => {
    const now = hal.now();
    if (now - s.lastScan < KEYPAD_DEBOUNCE_US) {
      hal.periodic();
      return 0;
    }
    s.lastScan = now;
    const k = scan(hal, s);
    const fresh = k && k !== s.current ? k : 0;
    s.current = k;
    return fresh;
  };
  const list = (c: Compiler, e: CE, what: string, line: number) => {
    if (e.t.k !== 'array') c.fail(`${what} untuk Keypad harus array.`, line);
    return e.ev as (L: Frame) => unknown[];
  };
  return {
    construct: (args, line, c) => {
      arity(c, 'Keypad', args, 5, 5, line);
      const keys = list(c, args[0], 'Peta tombol', line);
      const rows = list(c, args[1], 'Pin baris', line);
      const cols = list(c, args[2], 'Pin kolom', line);
      const [nr, nc] = args.slice(3).map((x) => num(c, x));
      return (L) => {
        const r = (rows(L) as number[]).slice(0, nr(L));
        const cl = (cols(L) as number[]).slice(0, nc(L));
        return { keys: (keys(L).flat(2) as number[]), rows: r, cols: cl, current: 0, lastScan: Number.NEGATIVE_INFINITY, begun: false } satisfies KeypadState;
      };
    },
    methods: {
      getKey: (e, args, line, c) => {
        arity(c, 'getKey', args, 0, 0, line);
        const rt = c.rt;
        return ce(CHAR, (L) => getKey(rt.hal!, e.ev(L) as KeypadState), line);
      },
      waitForKey: (e, args, line, c) => {
        arity(c, 'waitForKey', args, 0, 0, line);
        const rt = c.rt;
        return ce(CHAR, (L) => {
          const s = e.ev(L) as KeypadState;
          for (;;) {
            const k = getKey(rt.hal!, s);
            if (k) return k;
            rt.hal!.sleepUs(KEY_WAIT_US);
          }
        }, line);
      },
      isPressed: (e, args, line, c) => {
        arity(c, 'isPressed', args, 1, 1, line);
        const k = num(c, args[0]);
        return ce(BOOL, (L) => ((e.ev(L) as KeypadState).current === k(L) ? 1 : 0), line);
      },
      setDebounceTime: (_e, _a, line) => ce(VOID, () => undefined, line),
      setHoldTime: (_e, _a, line) => ce(VOID, () => undefined, line),
    },
  };
}
