// Pustaka Arduino / avr-libc untuk penerjemah, per board dan per #include.
import type { CompileBoard } from '../boards';
import type { CE, ClassDef, Compiler, Frame, Lib } from './compile';
import { RunError } from './errors';
import { PIN_MODES, type AvrPort } from './hal';
import { arity, botClass, btClass, ce, clientClass, serial2Class, serialClass, servoClass, stringClass, telegramMessageClass, wifiClass } from './libClasses';
import { dallasClass, dateTimeClass, DEVICE_DISCONNECTED_C, oledClass, OLED_CONSTANTS, oneWireClass, rtcClass, timeSpanClass, tm1637Class, TM1637_CONSTANTS } from './libDisplays';
import { mfrc522Class, rfidUidClass, spiClass } from './libRfid';
import { HTTP_METHODS, webServerClass } from './libWeb';
import { preferencesClass } from './libPrefs';
import { dhtClass, keypadClass, lcdClass, wireClass } from './libModules';
import { BOOL, CHAR, CSTR, F32, F64, I, STRING, VOID, isNum, isText, numText, usual, wrapper, type CType } from './types';

/** Header yang boleh di-include (sama dengan server kompilasi). */
export const ALLOWED_INCLUDES: Record<CompileBoard, string[]> = {
  esp32: ['Arduino.h', 'BluetoothSerial.h', 'WiFi.h', 'WiFiClientSecure.h', 'UniversalTelegramBot.h', 'ESP32Servo.h', 'Wire.h', 'LiquidCrystal_I2C.h', 'DHT.h', 'Keypad.h', 'OneWire.h', 'DallasTemperature.h', 'Adafruit_GFX.h', 'Adafruit_SSD1306.h', 'SPI.h', 'RTClib.h', 'TM1637Display.h', 'MFRC522.h', 'WebServer.h', 'Preferences.h'],
  uno: ['Arduino.h', 'Servo.h', 'Wire.h', 'LiquidCrystal_I2C.h', 'DHT.h', 'Keypad.h', 'OneWire.h', 'DallasTemperature.h', 'Adafruit_GFX.h', 'Adafruit_SSD1306.h', 'SPI.h', 'RTClib.h', 'TM1637Display.h', 'MFRC522.h'],
  atmega328p: ['avr/io.h', 'util/delay.h', 'avr/interrupt.h', 'stdint.h', 'stdbool.h'],
};

/** Nama yang baru tersedia setelah #include tertentu. */
const NEEDS_INCLUDE: Record<string, string> = {
  WiFi: 'WiFi.h', WL_CONNECTED: 'WiFi.h', WL_DISCONNECTED: 'WiFi.h', WL_IDLE_STATUS: 'WiFi.h', WIFI_STA: 'WiFi.h',
  WiFiClientSecure: 'WiFiClientSecure.h', UniversalTelegramBot: 'UniversalTelegramBot.h', BluetoothSerial: 'BluetoothSerial.h',
  WebServer: 'WebServer.h', Preferences: 'Preferences.h', HTTP_GET: 'WebServer.h', HTTP_POST: 'WebServer.h', HTTP_ANY: 'WebServer.h',
  Wire: 'Wire.h', LiquidCrystal_I2C: 'LiquidCrystal_I2C.h', DHT: 'DHT.h', DHT11: 'DHT.h', DHT22: 'DHT.h', Keypad: 'Keypad.h', makeKeymap: 'Keypad.h', NO_KEY: 'Keypad.h',
  OneWire: 'OneWire.h', DallasTemperature: 'DallasTemperature.h', Adafruit_SSD1306: 'Adafruit_SSD1306.h', SSD1306_WHITE: 'Adafruit_SSD1306.h',
  RTC_DS3231: 'RTClib.h', DateTime: 'RTClib.h', TimeSpan: 'RTClib.h', TM1637Display: 'TM1637Display.h', MFRC522: 'MFRC522.h', SPI: 'SPI.h',
  Servo: 'Servo.h', DDRB: 'avr/io.h', PORTB: 'avr/io.h', PINB: 'avr/io.h', _delay_ms: 'util/delay.h', _delay_us: 'util/delay.h', _BV: 'avr/io.h',
};

const ARDUINO_ONLY = new Set(['pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'delay', 'delayMicroseconds', 'millis', 'micros', 'Serial', 'setup', 'loop', 'tone', 'noTone', 'pulseIn', 'map', 'constrain', 'HIGH', 'LOW', 'OUTPUT', 'INPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'String', 'Servo']);
const AVR_REG = /^(TCCR\d[ABC]?|TCNT\d[HL]?|OCR\d[AB]?[HL]?|TIMSK\d|TIFR\d|ICR1[HL]?|ADMUX|ADCSR[AB]|ADC[HL]?|DIDR\d|UCSR0[ABC]|UBRR0[HL]?|UDR0|EICR[AB]|EIMSK|EIFR|PCICR|PCMSK\d|PCIFR|SREG|SPCR|SPSR|SPDR|TWCR|TWDR|TWBR|TWSR|WDTCSR|MCUCR|MCUSR|SMCR|PRR|ACSR|EECR|EEDR|EEAR[HL]?|GTCCR|ASSR|OSCCAL|CLKPR)$/;
const UNSUPPORTED_FN: Record<string, [string, string]> = {
  attachInterrupt: ['Interrupt (attachInterrupt) belum didukung simulator.', 'Gunakan polling: baca pin dengan digitalRead() di dalam loop().'],
  detachInterrupt: ['Interrupt (detachInterrupt) belum didukung simulator.', ''],
  interrupts: ['interrupts() belum didukung simulator.', ''],
  noInterrupts: ['noInterrupts() belum didukung simulator.', ''],
  sei: ['Interrupt (sei) belum didukung penerjemah di browser.', 'Gunakan polling register PINx di dalam perulangan.'],
  cli: ['Interrupt (cli) belum didukung penerjemah di browser.', ''],
  ISR: ['ISR (interrupt) belum didukung penerjemah di browser.', 'Gunakan polling register PINx di dalam perulangan.'],
  EEPROM: ['EEPROM belum didukung simulator.', ''],
  Serial1: ['Hanya Serial yang tersedia di simulator.', 'Gunakan Serial.'],
  Serial2: ['Serial2 hanya ada di ESP32.', 'Di Uno gunakan Serial (pin D0 RX, D1 TX).'],
  xTaskCreate: ['FreeRTOS task belum didukung simulator.', 'Tulis semua pekerjaan di loop() dengan millis().'],
  xTaskCreatePinnedToCore: ['FreeRTOS task belum didukung simulator.', 'Tulis semua pekerjaan di loop() dengan millis().'],
  vTaskDelay: ['FreeRTOS belum didukung simulator.', 'Gunakan delay().'],
  esp_deep_sleep_start: ['Deep sleep belum didukung simulator.', ''],
  analogReference: ['analogReference() belum didukung simulator.', ''],
  printf: ['printf() tanpa Serial belum didukung.', 'Gunakan Serial.print() atau Serial.printf().'],
  malloc: ['Memori dinamis (malloc) belum didukung.', 'Gunakan array biasa.'],
};
const ESP_ONLY = new Set(['ledcSetup', 'ledcAttachPin', 'ledcWrite', 'ledcAttach', 'ledcDetachPin', 'WiFi', 'BluetoothSerial', 'UniversalTelegramBot', 'WiFiClientSecure', 'INPUT_PULLDOWN', 'WebServer', 'Preferences']);

const n = (c: Compiler, e: CE, t: CType = I(32)) => c.conv(e, t) as (L: Frame) => number;

type Fn = (args: CE[], line: number, c: Compiler) => CE;

function hal(c: Compiler) {
  const rt = c.rt;
  return () => rt.hal!;
}

export function makeLib(board: CompileBoard, includes: ReadonlySet<string>): Lib {
  const avr = board !== 'esp32';
  const has = (h: string) => includes.has(h);
  const classes = new Map<string, ClassDef>();
  const ids = new Map<string, (line: number, c: Compiler) => CE>();
  const functions = new Map<string, Fn>();

  const konst = (name: string, t: CType, v: number | string) => ids.set(name, (line) => ({ t, ev: () => v, konst: v, line }));
  const obj = (name: string, cls: string) => {
    const inst = {};
    ids.set(name, (line) => ({ t: { k: 'obj', cls }, ev: () => inst, line }));
  };

  classes.set('String', stringClass());
  konst('true', BOOL, 1);
  // F("teks") menyimpan teks di flash pada board asli; di penerjemah teks dipakai apa adanya.
  functions.set('F', (args, line, c) => {
    arity(c, 'F', args, 1, 1, line);
    if (!isText(args[0].t)) c.fail('F() hanya untuk teks, mis. F("Halo").', line);
    return args[0];
  });
  {
    const d = new Date();
    const mon = 'JanFebMarAprMayJunJulAugSepOctNovDec'.slice(d.getMonth() * 3, d.getMonth() * 3 + 3);
    konst('__DATE__', CSTR, `${mon} ${String(d.getDate()).padStart(2, ' ')} ${d.getFullYear()}`);
    konst('__TIME__', CSTR, [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':'));
  }
  konst('false', BOOL, 0);
  konst('NULL', I(16), 0);
  const dbl = avr ? F32 : F64;

  if (board === 'atmega328p') {
    konst('F_CPU', I(32, true), 8_000_000);
  } else {
    classes.set('HardwareSerial', serialClass(board));
    obj('Serial', 'HardwareSerial');
    konst('HIGH', I(16), 1);
    konst('LOW', I(16), 0);
    for (const [k, v] of Object.entries(PIN_MODES[board])) konst(k, I(16), v);
    konst('LED_BUILTIN', I(16), board === 'esp32' ? 2 : 13);
    const analog = board === 'esp32' ? { A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35 } : { A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19 };
    for (const [k, v] of Object.entries(analog)) konst(k, I(16), v);
    konst('PI', dbl, Math.PI);
    konst('NAN', F32, Number.NaN);
    konst('HALF_PI', dbl, Math.PI / 2);
    konst('TWO_PI', dbl, Math.PI * 2);
    konst('DEG_TO_RAD', dbl, Math.PI / 180);
    konst('RAD_TO_DEG', dbl, 180 / Math.PI);
    konst('EULER', dbl, Math.E);
    konst('DEC', I(16), 10);
    konst('HEX', I(16), 16);
    konst('OCT', I(16), 8);
    konst('BIN', I(16), 2);
    konst('MSBFIRST', I(16), 1);
    konst('LSBFIRST', I(16), 0);
    if (board === 'uno') konst('F_CPU', I(32, true), 16_000_000);
    arduinoFunctions(board, functions);
  }

  if (board === 'esp32') {
    if (has('WiFi.h') || has('WiFiClientSecure.h') || has('UniversalTelegramBot.h') || has('WebServer.h')) {
      classes.set('WiFiClass', wifiClass());
      obj('WiFi', 'WiFiClass');
      for (const [k, v] of Object.entries({ WL_IDLE_STATUS: 0, WL_NO_SSID_AVAIL: 1, WL_CONNECTED: 3, WL_CONNECT_FAILED: 4, WL_DISCONNECTED: 6, WIFI_OFF: 0, WIFI_STA: 1, WIFI_AP: 2, WIFI_AP_STA: 3 })) konst(k, I(32), v);
      classes.set('WiFiClient', clientClass());
    }
    if (has('WiFiClientSecure.h') || has('UniversalTelegramBot.h')) classes.set('WiFiClientSecure', clientClass());
    if (has('UniversalTelegramBot.h')) {
      classes.set('UniversalTelegramBot', botClass());
      classes.set('telegramMessage', telegramMessageClass());
      konst('TELEGRAM_CERTIFICATE_ROOT', { k: 'cstr' }, '');
    }
    if (has('WebServer.h')) {
      classes.set('WebServer', webServerClass());
      for (const [k, v] of Object.entries(HTTP_METHODS)) konst(k, I(32), v);
    }
    if (has('Preferences.h')) classes.set('Preferences', preferencesClass());
    if (has('BluetoothSerial.h')) classes.set('BluetoothSerial', btClass());
    if (has('ESP32Servo.h')) {
      classes.set('Servo', servoClass('esp32'));
      classes.set('ESP32PWM', { construct: () => () => ({}), methods: {} });
    }
  }
  if (board === 'uno' && has('Servo.h')) classes.set('Servo', servoClass('uno'));
  if (board === 'esp32') {
    classes.set('HardwareSerial2', serial2Class());
    obj('Serial2', 'HardwareSerial2');
    konst('SERIAL_8N1', I(32, true), 0x800001c);
  }
  if (board !== 'atmega328p') {
    if (has('Wire.h') || has('LiquidCrystal_I2C.h')) {
      classes.set('TwoWire', wireClass());
      obj('Wire', 'TwoWire');
    }
    if (has('LiquidCrystal_I2C.h')) classes.set('LiquidCrystal_I2C', lcdClass());
    if (has('DHT.h')) {
      classes.set('DHT', dhtClass());
      for (const [k, v] of Object.entries({ DHT11: 11, DHT21: 21, DHT22: 22, AM2301: 21, AM2302: 22 })) konst(k, I(16, true), v);
    }
    if (has('Wire.h') || has('Adafruit_SSD1306.h') || has('RTClib.h')) {
      classes.set('TwoWire', wireClass());
      obj('Wire', 'TwoWire');
    }
    if (has('Adafruit_SSD1306.h')) {
      classes.set('Adafruit_SSD1306', oledClass());
      for (const [k, v] of Object.entries(OLED_CONSTANTS)) konst(k, I(16, true), v);
    }
    if (has('RTClib.h')) {
      classes.set('DateTime', dateTimeClass());
      classes.set('TimeSpan', timeSpanClass());
      classes.set('RTC_DS3231', rtcClass());
    }
    if (has('TM1637Display.h')) {
      classes.set('TM1637Display', tm1637Class(board));
      for (const [k, v] of Object.entries(TM1637_CONSTANTS)) konst(k, I(8, true), v);
    }
    if (has('SPI.h') || has('MFRC522.h')) {
      classes.set('SPIClass', spiClass());
      obj('SPI', 'SPIClass');
    }
    if (has('MFRC522.h')) {
      classes.set('MFRC522_Uid', rfidUidClass());
      classes.set('MFRC522', mfrc522Class(board));
    }
    if (has('OneWire.h') || has('DallasTemperature.h')) classes.set('OneWire', oneWireClass());
    if (has('DallasTemperature.h')) {
      classes.set('DallasTemperature', dallasClass());
      konst('DEVICE_DISCONNECTED_C', I(16), DEVICE_DISCONNECTED_C);
    }
    if (has('Keypad.h')) {
      classes.set('Keypad', keypadClass(board));
      konst('NO_KEY', CHAR, 0);
      functions.set('makeKeymap', (args, line, c) => {
        arity(c, 'makeKeymap', args, 1, 1, line);
        return args[0];
      });
    }
  }

  if (board === 'uno' || has('avr/io.h')) avrRegisters(ids, functions);
  if (board === 'atmega328p' && has('util/delay.h')) {
    functions.set('_delay_ms', delayFn('_delay_ms', 1000));
    functions.set('_delay_us', delayFn('_delay_us', 1));
  }
  mathFunctions(functions, dbl);

  const explainUnknown = (name: string): [string, string] | undefined => {
    const inc = Object.hasOwn(NEEDS_INCLUDE, name) ? NEEDS_INCLUDE[name] : undefined;
    if (inc && ALLOWED_INCLUDES[board].includes(inc) && !has(inc)) return [`"${name}" belum dikenal.`, `Tambahkan #include <${inc}> di baris paling atas.`];
    if (board === 'atmega328p' && ARDUINO_ONLY.has(name))
      return [`${name} adalah bagian dari Arduino dan tidak ada di ATmega328P mandiri (C murni).`, 'Gunakan register: DDRx untuk arah pin, PORTx untuk menulis, PINx untuk membaca, dan _delay_ms() untuk jeda.'];
    if (AVR_REG.test(name)) return board === 'esp32' ? [`Register AVR ${name} tidak ada di ESP32.`, ''] : [`Register ${name} belum didukung penerjemah di browser.`, 'Yang didukung: DDRx, PORTx, dan PINx (x = B, C, D).'];
    if (Object.hasOwn(UNSUPPORTED_FN, name)) return UNSUPPORTED_FN[name];
    if (board !== 'esp32' && ESP_ONLY.has(name)) return [`${name} hanya ada di ESP32.`, ''];
    if (board === 'esp32' && /^(DDR|PORT|PIN)[BCD]$/.test(name)) return [`Register AVR ${name} tidak ada di ESP32.`, 'Gunakan pinMode() dan digitalWrite().'];
    return undefined;
  };

  return { classes, ids, functions, explainUnknown };
}

function delayFn(name: string, scaleUs: number): Fn {
  return (args, line, c) => {
    arity(c, name, args, 1, 1, line);
    const v = n(c, args[0], F64);
    const h = hal(c);
    return ce(VOID, (L) => h().sleepUs(Math.max(0, v(L)) * scaleUs), line);
  };
}

function avrRegisters(ids: Map<string, (line: number, c: Compiler) => CE>, functions: Map<string, Fn>): void {
  const U8 = I(8, true);
  for (const port of ['B', 'C', 'D'] as AvrPort[]) {
    for (const reg of ['DDR', 'PORT', 'PIN'] as const) {
      ids.set(`${reg}${port}`, (line, c) => {
        const h = hal(c);
        return { t: U8, ev: () => h().regRead(port, reg), set: (_L, v) => h().regWrite(port, reg, v as number), line };
      });
      const bits = port === 'C' ? 7 : 8;
      for (let b = 0; b < bits; b++) {
        for (const name of [`P${port}${b}`, `DD${port}${b}`, `PORT${port}${b}`, `PIN${port}${b}`]) ids.set(name, (line) => ({ t: I(16), ev: () => b, konst: b, line }));
      }
    }
  }
  functions.set('_BV', (args, line, c) => {
    arity(c, '_BV', args, 1, 1, line);
    const b = n(c, args[0]);
    return c.fold(ce(I(16), (L) => (1 << b(L)) & 0xffff, line), args);
  });
}

function arduinoFunctions(board: CompileBoard, f: Map<string, Fn>): void {
  const INT = I(board === 'esp32' ? 32 : 16);
  const U32 = I(32, true);
  const voidHal = (name: string, count: number, run: (h: ReturnType<ReturnType<typeof hal>>, v: number[]) => void): Fn => (args, line, c) => {
    arity(c, name, args, count, count, line);
    const evs = args.map((a) => n(c, a));
    const h = hal(c);
    return ce(VOID, (L) => run(h(), evs.map((e) => e(L))), line);
  };
  f.set('pinMode', voidHal('pinMode', 2, (h, [p, m]) => h.pinMode(p, m)));
  f.set('digitalWrite', voidHal('digitalWrite', 2, (h, [p, v]) => h.digitalWrite(p, v)));
  f.set('analogWrite', voidHal('analogWrite', 2, (h, [p, v]) => h.analogWrite(p, v)));
  f.set('noTone', voidHal('noTone', 1, (h, [p]) => h.tone(p, 0)));
  f.set('digitalRead', (args, line, c) => {
    arity(c, 'digitalRead', args, 1, 1, line);
    const p = n(c, args[0]);
    const h = hal(c);
    return ce(INT, (L) => h().digitalRead(p(L)), line);
  });
  f.set('analogRead', (args, line, c) => {
    arity(c, 'analogRead', args, 1, 1, line);
    const p = n(c, args[0]);
    const h = hal(c);
    return ce(INT, (L) => h().analogRead(p(L)), line);
  });
  f.set('delay', (args, line, c) => {
    arity(c, 'delay', args, 1, 1, line);
    const ms = n(c, args[0], U32);
    const h = hal(c);
    return ce(VOID, (L) => h().sleepUs(ms(L) * 1000), line);
  });
  f.set('delayMicroseconds', (args, line, c) => {
    arity(c, 'delayMicroseconds', args, 1, 1, line);
    const us = n(c, args[0], I(board === 'esp32' ? 32 : 16, true));
    const h = hal(c);
    return ce(VOID, (L) => h().sleepUs(us(L)), line);
  });
  f.set('millis', (args, line, c) => {
    arity(c, 'millis', args, 0, 0, line);
    const h = hal(c);
    return ce(U32, () => Math.floor(h().now() / 1000) >>> 0, line);
  });
  f.set('micros', (args, line, c) => {
    arity(c, 'micros', args, 0, 0, line);
    const h = hal(c);
    return ce(U32, () => Math.floor(h().now()) >>> 0, line);
  });
  f.set('yield', (_a, line, c) => {
    const h = hal(c);
    return ce(VOID, () => h().periodic(), line);
  });
  const pulse: Fn = (args, line, c) => {
    arity(c, 'pulseIn', args, 2, 3, line);
    const [p, lv] = args.map((a) => n(c, a));
    const to = args[2] ? n(c, args[2], U32) : () => 1_000_000;
    const h = hal(c);
    return ce(U32, (L) => h().pulseIn(p(L), lv(L), to(L)), line);
  };
  f.set('pulseIn', pulse);
  f.set('pulseInLong', pulse);
  f.set('tone', (args, line, c) => {
    arity(c, 'tone', args, 2, 3, line);
    const [p, fr, d] = args.map((a) => n(c, a, U32));
    const h = hal(c);
    return ce(VOID, (L) => h().tone(p(L), fr(L), d ? d(L) : 0), line);
  });
  f.set('shiftOut', (args, line, c) => {
    arity(c, 'shiftOut', args, 4, 4, line);
    const [dp, cp, order, val] = args.map((a) => n(c, a));
    const h = hal(c);
    return ce(VOID, (L) => {
      const hh = h();
      const v = val(L) & 0xff;
      const msb = order(L) === 1;
      for (let i = 0; i < 8; i++) {
        hh.digitalWrite(dp(L), msb ? (v >> (7 - i)) & 1 : (v >> i) & 1);
        hh.digitalWrite(cp(L), 1);
        hh.digitalWrite(cp(L), 0);
      }
    }, line);
  });
  f.set('random', (args, line, c) => {
    arity(c, 'random', args, 1, 2, line);
    const [a, b] = args.map((x) => n(c, x));
    const pick = (lo: number, hi: number) => (hi <= lo ? lo : lo + Math.floor(Math.random() * (hi - lo)));
    return ce(I(32), b ? (L) => pick(a(L), b(L)) : (L) => pick(0, a(L)), line);
  });
  f.set('randomSeed', (args, line, c) => {
    arity(c, 'randomSeed', args, 1, 1, line);
    const a = args[0].ev;
    return ce(VOID, (L) => void a(L), line);
  });
  f.set('map', (args, line, c) => {
    arity(c, 'map', args, 5, 5, line);
    const [x, a, b, p, q] = args.map((e) => n(c, e));
    const w = wrapper(I(32));
    return c.fold(ce(I(32), (L) => {
      const d = b(L) - a(L);
      if (d === 0) throw new RunError('map(): batas masukan sama, jadi terjadi pembagian dengan nol.', line);
      return w(Math.trunc(w(Math.imul(w(x(L) - a(L)), w(q(L) - p(L)))) / d) + p(L));
    }, line), args);
  });
  f.set('String', (args, line, c) => {
    arity(c, 'String', args, 0, 2, line);
    if (!args.length) return ce(STRING, () => '', line);
    const [x, fmt] = args;
    if (!fmt) return { ...ce(STRING, c.text(x), line), konst: typeof x.konst === 'string' ? x.konst : undefined };
    const fv = n(c, fmt);
    if (x.t.k === 'float') return ce(STRING, (L) => numText(x.ev(L) as number, x.t, 10, fv(L)), line);
    if (!isNum(x.t)) c.fail('String(nilai, format) hanya untuk angka.', line);
    const v = n(c, x, x.t.k === 'int' && x.t.u ? I(32, true) : I(32));
    return ce(STRING, (L) => numText(v(L), x.t, fv(L)), line);
  });
  f.set('bit', (args, line, c) => {
    arity(c, 'bit', args, 1, 1, line);
    const b = n(c, args[0]);
    return c.fold(ce(U32, (L) => 2 ** b(L) >>> 0, line), args);
  });
  f.set('bitRead', (args, line, c) => {
    arity(c, 'bitRead', args, 2, 2, line);
    const [v, b] = args.map((a) => n(c, a, I(32, true)));
    return c.fold(ce(INT, (L) => (v(L) >>> b(L)) & 1, line), args);
  });
  const bitMod = (name: string, op: (v: number, b: number, x: number) => number, count: number): Fn => (args, line, c) => {
    arity(c, name, args, count, count, line);
    const target = args[0];
    if (!target.set || !isNum(target.t)) c.fail(`${name}() butuh variabel angka sebagai nilai pertama.`, line);
    const get = n(c, target, I(32, true));
    const b = n(c, args[1]);
    const x = args[2] ? n(c, args[2]) : () => 0;
    const w = wrapper(target.t);
    const set = target.set!;
    return ce(target.t, (L) => {
      const v = w(op(get(L), b(L), x(L)));
      set(L, v);
      return v;
    }, line);
  };
  f.set('bitSet', bitMod('bitSet', (v, b) => v | (1 << b), 2));
  f.set('bitClear', bitMod('bitClear', (v, b) => v & ~(1 << b), 2));
  f.set('bitWrite', bitMod('bitWrite', (v, b, x) => (x ? v | (1 << b) : v & ~(1 << b)), 3));
  f.set('lowByte', (args, line, c) => {
    arity(c, 'lowByte', args, 1, 1, line);
    const v = n(c, args[0]);
    return ce(I(8, true), (L) => v(L) & 0xff, line);
  });
  f.set('highByte', (args, line, c) => {
    arity(c, 'highByte', args, 1, 1, line);
    const v = n(c, args[0]);
    return ce(I(8, true), (L) => (v(L) >> 8) & 0xff, line);
  });
  const charTest = (name: string, re: RegExp): Fn => (args, line, c) => {
    arity(c, name, args, 1, 1, line);
    const v = n(c, args[0]);
    return ce(BOOL, (L) => (re.test(String.fromCharCode(v(L) & 0xff)) ? 1 : 0), line);
  };
  f.set('isDigit', charTest('isDigit', /[0-9]/));
  f.set('isAlpha', charTest('isAlpha', /[A-Za-z]/));
  f.set('isAlphaNumeric', charTest('isAlphaNumeric', /[A-Za-z0-9]/));
  f.set('isSpace', charTest('isSpace', /[ \t\n\r\f\v]/));
  f.set('isUpperCase', charTest('isUpperCase', /[A-Z]/));
  f.set('isLowerCase', charTest('isLowerCase', /[a-z]/));
  f.set('isPunct', charTest('isPunct', /[!-/:-@[-`{-~]/));
  if (board === 'esp32') ledc(f);
}

function ledc(f: Map<string, Fn>): void {
  const chanFreq = new Map<number, number>();
  const chanBits = new Map<number, number>();
  const chanPin = new Map<number, number>();
  const pinCfg = new Map<number, { freq: number; bits: number }>();
  const nums = (c: Compiler, args: CE[]) => args.map((a) => n(c, a, F64));
  f.set('ledcSetup', (args, line, c) => {
    arity(c, 'ledcSetup', args, 3, 3, line);
    const [ch, fr, b] = nums(c, args);
    return ce(F64, (L) => {
      chanFreq.set(ch(L), fr(L));
      chanBits.set(ch(L), b(L));
      return fr(L);
    }, line);
  });
  f.set('ledcAttachPin', (args, line, c) => {
    arity(c, 'ledcAttachPin', args, 2, 2, line);
    const [p, ch] = nums(c, args);
    return ce(VOID, (L) => void chanPin.set(ch(L), p(L)), line);
  });
  f.set('ledcAttach', (args, line, c) => {
    arity(c, 'ledcAttach', args, 3, 3, line);
    const [p, fr, b] = nums(c, args);
    return ce(BOOL, (L) => {
      pinCfg.set(p(L), { freq: fr(L), bits: b(L) });
      return 1;
    }, line);
  });
  f.set('ledcDetachPin', (args, line, c) => {
    arity(c, 'ledcDetachPin', args, 1, 1, line);
    const [p] = nums(c, args);
    const h = hal(c);
    return ce(VOID, (L) => {
      for (const [ch, pin] of chanPin) if (pin === p(L)) chanPin.delete(ch);
      h().pwm(p(L), 0, 0);
    }, line);
  });
  f.set('ledcWrite', (args, line, c) => {
    arity(c, 'ledcWrite', args, 2, 2, line);
    const [x, d] = nums(c, args);
    const h = hal(c);
    return ce(VOID, (L) => {
      const k = x(L);
      const cfg = pinCfg.get(k);
      if (cfg) {
        h().pwm(k, cfg.freq, d(L) / (2 ** cfg.bits - 1));
        return;
      }
      const pin = chanPin.get(k);
      const bits = chanBits.get(k);
      if (pin === undefined || !bits) return;
      h().pwm(pin, chanFreq.get(k) ?? 0, d(L) / (2 ** bits - 1));
    }, line);
  });
}

function mathFunctions(f: Map<string, Fn>, dbl: CType): void {
  const math1 = (name: string, fn: (x: number) => number): Fn => (args, line, c) => {
    arity(c, name, args, 1, 1, line);
    const x = n(c, args[0], F64);
    const r = dbl.k === 'float' && dbl.bits === 32 ? Math.fround : (v: number) => v;
    return c.fold(ce(dbl, (L) => r(fn(x(L))), line), args);
  };
  const math2 = (name: string, fn: (x: number, y: number) => number): Fn => (args, line, c) => {
    arity(c, name, args, 2, 2, line);
    const [x, y] = args.map((a) => n(c, a, F64));
    const r = dbl.k === 'float' && dbl.bits === 32 ? Math.fround : (v: number) => v;
    return c.fold(ce(dbl, (L) => r(fn(x(L), y(L))), line), args);
  };
  for (const [k, fn] of Object.entries({ sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, exp: Math.exp, log: Math.log, log10: Math.log10, fabs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: (x: number) => (x < 0 ? -Math.round(-x) : Math.round(x)), trunc: Math.trunc }))
    f.set(k, math1(k, fn));
  f.set('pow', math2('pow', Math.pow));
  for (const [k, test] of Object.entries({ isnan: Number.isNaN, isinf: (x: number) => x === Infinity || x === -Infinity })) {
    f.set(k, (args, line, c) => {
      arity(c, k, args, 1, 1, line);
      const x = n(c, args[0], F64);
      return ce(I(16), (L) => (test(x(L)) ? 1 : 0), line);
    });
  }
  f.set('atan2', math2('atan2', Math.atan2));
  f.set('fmod', math2('fmod', (x, y) => x % y));
  f.set('hypot', math2('hypot', Math.hypot));
  const pick = (name: string, cmp: (a: number, b: number) => boolean): Fn => (args, line, c) => {
    arity(c, name, args, 2, 2, line);
    const [a, b] = args;
    if (!isNum(a.t) || !isNum(b.t)) c.fail(`${name}() hanya untuk angka.`, line);
    const t = usual(a.t, b.t, c.bt);
    const x = c.conv(a, t) as (L: Frame) => number;
    const y = c.conv(b, t) as (L: Frame) => number;
    return c.fold(ce(t, (L) => {
      const p = x(L);
      const q = y(L);
      return cmp(p, q) ? p : q;
    }, line), args);
  };
  f.set('min', pick('min', (a, b) => a < b));
  f.set('max', pick('max', (a, b) => a > b));
  f.set('constrain', (args, line, c) => {
    arity(c, 'constrain', args, 3, 3, line);
    if (!args.every((a) => isNum(a.t))) c.fail('constrain() hanya untuk angka.', line);
    const t = usual(usual(args[0].t, args[1].t, c.bt), args[2].t, c.bt);
    const [x, lo, hi] = args.map((a) => c.conv(a, t) as (L: Frame) => number);
    return c.fold(ce(t, (L) => {
      const v = x(L);
      const a = lo(L);
      const b = hi(L);
      return v < a ? a : v > b ? b : v;
    }, line), args);
  });
  f.set('abs', (args, line, c) => {
    arity(c, 'abs', args, 1, 1, line);
    const a = args[0];
    if (!isNum(a.t)) c.fail('abs() hanya untuk angka.', line);
    const t = a.t.k === 'float' ? a.t : usual(a.t, a.t, c.bt);
    const x = c.conv(a, t) as (L: Frame) => number;
    const w = wrapper(t);
    return c.fold(ce(t, (L) => w(Math.abs(x(L))), line), args);
  });
  f.set('sq', (args, line, c) => {
    arity(c, 'sq', args, 1, 1, line);
    const a = args[0];
    if (!isNum(a.t)) c.fail('sq() hanya untuk angka.', line);
    const t = usual(a.t, a.t, c.bt);
    const x = c.conv(a, t) as (L: Frame) => number;
    const w = t.k === 'float' ? (v: number) => v : wrapper(t);
    return c.fold(ce(t, (L) => w(x(L) * x(L)), line), args);
  });
}

export { isText };
