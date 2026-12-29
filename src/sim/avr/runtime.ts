import {
  ADCMuxInputType,
  AVRADC,
  AVRIOPort,
  AVRSPI,
  AVRTimer,
  AVRTWI,
  AVRUSART,
  CPU,
  adcConfig,
  avrInstruction,
  portBConfig,
  portCConfig,
  portDConfig,
  spiConfig,
  timer0Config,
  timer1Config,
  timer2Config,
  twiConfig,
  usart0Config,
  type TWIEventHandler,
} from 'avr8js';
import type { SimBus } from '../bus';
import type { Clock } from '../clock';
import { atmegaPinId, unoPinId } from '../boardPins';
import { Emitter } from '../emitter';
import type { InputChannel } from '../inputs';
import type { SimEvent } from '../protocol';
import { parseIntelHex } from './hex';

export type AvrMcu = 'uno' | 'atmega328p';

export interface AvrHost {
  inputs: InputChannel;
  bus: SimBus;
  emit: (e: SimEvent) => void;
}

export interface AvrEngine {
  /** Jalankan `ms` milidetik waktu simulasi (sinkron). */
  run(ms: number): void;
  nowUs(): number;
}

type Port = 'B' | 'C' | 'D';
const FREQ: Record<AvrMcu, number> = { uno: 16e6, atmega328p: 8e6 };
/** Masukan (tombol, Serial) diperbarui paling lambat setiap 1 ms simulasi. */
const INPUT_REFRESH_US = 1000;
const ADC_VREF = 5;

/** Pin keluaran PWM perangkat keras: register kontrol, bit COM, register OCR, port/bit, frekuensi analogWrite. */
const PWM_PINS: { tccr: number; com: number; ocr: number; port: Port; bit: number; freq: number }[] = [
  { tccr: 0x44, com: 7, ocr: 0x47, port: 'D', bit: 6, freq: 976.5 },
  { tccr: 0x44, com: 5, ocr: 0x48, port: 'D', bit: 5, freq: 976.5 },
  { tccr: 0x80, com: 7, ocr: 0x88, port: 'B', bit: 1, freq: 490.2 },
  { tccr: 0x80, com: 5, ocr: 0x8a, port: 'B', bit: 2, freq: 490.2 },
  { tccr: 0xb0, com: 7, ocr: 0xb3, port: 'B', bit: 3, freq: 490.2 },
  { tccr: 0xb0, com: 5, ocr: 0xb4, port: 'D', bit: 3, freq: 490.2 },
];

function unoPin(port: Port, bit: number): string | undefined {
  if (port === 'D') return unoPinId(bit);
  if (port === 'B') return bit <= 5 ? unoPinId(8 + bit) : undefined;
  return bit <= 5 ? unoPinId(14 + bit) : undefined;
}

export function createAvr(hex: string, host: AvrHost, mcu: AvrMcu): AvrEngine {
  const { bus, inputs } = host;
  bus.inputs = inputs;
  const freq = FREQ[mcu];
  const program = new Uint16Array(0x8000 / 2);
  new Uint8Array(program.buffer).set(parseIntelHex(hex).subarray(0, 0x8000));
  const cpu = new CPU(program);
  new AVRTimer(cpu, timer0Config);
  new AVRTimer(cpu, timer1Config);
  new AVRTimer(cpu, timer2Config);
  const ports: Record<Port, AVRIOPort> = {
    B: new AVRIOPort(cpu, portBConfig),
    C: new AVRIOPort(cpu, portCConfig),
    D: new AVRIOPort(cpu, portDConfig),
  };
  const ddrAddr: Record<Port, number> = { B: portBConfig.DDR, C: portCConfig.DDR, D: portDConfig.DDR };
  const usart = new AVRUSART(cpu, usart0Config, freq);
  const adc = new AVRADC(cpu, adcConfig);

  const nowUs = () => (cpu.cycles / freq) * 1e6;
  const clock: Clock = { nowUs, sleepUs: () => {}, tick: () => {} };
  const out = new Emitter(host.emit, clock, bus);
  const pinId = (port: Port, bit: number) => (mcu === 'uno' ? unoPin(port, bit) : atmegaPinId(port, bit));
  const pwmOwned = (port: Port, bit: number) =>
    PWM_PINS.some((p) => p.port === port && p.bit === bit && (cpu.data[p.tccr] >> p.com) & 1);

  let pinWritten = false;

  // Keluaran port → bus.
  for (const port of ['B', 'C', 'D'] as Port[]) {
    ports[port].addListener((value) => {
      const ddr = cpu.data[ddrAddr[port]];
      const t = nowUs();
      for (let bit = 0; bit < 8; bit++) {
        const id = pinId(port, bit);
        if (!id || pwmOwned(port, bit)) continue;
        const isOut = (ddr >> bit) & 1;
        const level = ((value >> bit) & 1) as 0 | 1;
        const cur = bus.pins.get(id);
        if (isOut) {
          if (cur?.mode !== 'output' || cur.level !== level || cur.pwm) {
            if (cur?.mode !== 'output') bus.setMode(id, 'output', t);
            bus.write(id, level, t);
            out.dirty();
            pinWritten = true;
          }
        } else {
          const mode = level ? 'pullup' : 'input';
          if (cur?.mode !== mode && (cur || mode === 'pullup')) {
            bus.setMode(id, mode, t);
            out.dirty();
            // Melepas jalur bisa memicu komponen (mis. DHT22 mulai menjawab): hitung ulang tepi berikutnya.
            pinWritten = true;
          }
        }
      }
      refreshInputs();
    });
  }

  // PWM perangkat keras dibaca dari register timer, bukan dari kedipan pin.
  const syncPwm = () => {
    const t = nowUs();
    for (const p of PWM_PINS) {
      const id = pinId(p.port, p.bit);
      if (!id || !((cpu.data[p.tccr] >> p.com) & 1)) continue;
      const duty = cpu.data[p.ocr] / 255;
      const cur = bus.pins.get(id)?.pwm;
      if (!cur || Math.abs(cur.duty - duty) > 1e-3) {
        bus.setPwm(id, p.freq, duty, t);
        out.dirty();
      }
    }
  };

  // Level pin masukan dari bus (tombol, ECHO, pull-up) → PINx.
  const refreshInputs = () => {
    const levels = bus.levels(nowUs());
    const n = bus.netlist();
    for (const port of ['B', 'C', 'D'] as Port[]) {
      const ddr = cpu.data[ddrAddr[port]];
      for (let bit = 0; bit < 8; bit++) {
        const id = pinId(port, bit);
        if (!id || (ddr >> bit) & 1) continue;
        ports[port].setPin(bit, levels.get(n.netOf(bus.ref(id)))?.level === 1);
      }
    }
  };

  const defaultAdcRead = adc.onADCRead;
  adc.onADCRead = (input) => {
    if (input.type === ADCMuxInputType.SingleEnded) {
      const id = mcu === 'uno' ? unoPinId(14 + input.channel) : atmegaPinId('C', input.channel);
      adc.channelValues[input.channel] = id ? Math.min(ADC_VREF, bus.volts(id, nowUs())) : 0;
    }
    defaultAdcRead.call(adc, input);
  };

  usart.onByteTransmit = (b) => out.serial(String.fromCharCode(b));

  // I2C (TWI) diteruskan ke komponen virtual: LCD PCF8574, OLED SSD1306, RTC DS3231.
  const twi = new AVRTWI(cpu, twiConfig, freq);
  const sda = mcu === 'uno' ? 'A4' : atmegaPinId('C', 4)!;
  const scl = mcu === 'uno' ? 'A5' : atmegaPinId('C', 5)!;
  const devices = bus.models.devices;
  const warnedI2c = new Set<number>();
  const i2c: TWIEventHandler = {
    start: () => twi.completeStart(),
    stop: () => {
      devices.i2cStop();
      twi.completeStop();
    },
    connectToSlave: (addr, write) => {
      const ack = devices.i2cConnect(addr, sda, scl, nowUs(), !write);
      if (!ack && !warnedI2c.has(addr)) {
        warnedI2c.add(addr);
        out.event({ t: 'warn', message: `Tidak ada perangkat I2C yang menjawab di alamat 0x${addr.toString(16)}. Periksa kabel SDA/SCL, catu modul, dan alamatnya.` });
      }
      twi.completeConnect(ack);
    },
    writeByte: (value) => {
      const ack = devices.i2cWrite(value);
      out.dirty();
      twi.completeWrite(ack);
    },
    readByte: () => twi.completeRead(devices.i2cRead()),
  };
  twi.eventHandler = i2c;

  // SPI perangkat keras (SCK PB5, MISO PB4, MOSI PB3) diteruskan ke pembaca RFID RC522.
  const spi = new AVRSPI(cpu, spiConfig, freq);
  const spiPin = (bit: number) => (mcu === 'uno' ? unoPinId(8 + bit)! : atmegaPinId('B', bit)!);
  spi.onByte = (value) => {
    const t = nowUs();
    const miso = devices.spiTransfer(value, spiPin(5), spiPin(3), spiPin(4), t);
    const w = devices.takeRfidWarning();
    if (w) out.event({ t: 'warn', message: w });
    cpu.addClockEvent(() => spi.completeTransfer(miso), spi.transferCycles);
  };

  const feedSerial = () => {
    if (inputs.available('serial') && !usart.rxBusy) usart.writeByte(inputs.read('serial'));
  };

  /** ATmega lepas butuh catu di VCC dan GND; board Uno bertenaga USB. */
  const powered = (): boolean => {
    if (mcu === 'uno') return true;
    const lv = bus.levels(nowUs());
    const n = bus.netlist();
    return lv.get(n.netOf(bus.ref('P7')))?.level === 1 && lv.get(n.netOf(bus.ref('P8')))?.level === 0;
  };
  let warnedPower = false;

  // Tulisan pin bisa memicu komponen (mis. TRIG → ECHO HC-SR04): langkah berhenti di situ
  // supaya waktu tepi berikutnya dihitung ulang, bukan baru terlihat di penyegaran berikutnya.
  const step = (untilUs: number) => {
    const until = (untilUs / 1e6) * freq;
    pinWritten = false;
    while (cpu.cycles < until && !pinWritten) {
      avrInstruction(cpu);
      cpu.tick();
    }
  };

  return {
    nowUs,
    run(ms: number) {
      const end = nowUs() + ms * 1000;
      if (!powered()) {
        if (!warnedPower) {
          warnedPower = true;
          out.event({ t: 'error', message: 'ATmega328P tidak mendapat catu daya: sambungkan VCC (pin 7) ke 5V dan GND (pin 8) ke GND.' });
        }
        return;
      }
      // Level awal pin masukan (pull-up modul, tombol) sudah terlihat sejak instruksi pertama.
      refreshInputs();
      while (nowUs() < end) {
        const next = Math.min(end, nowUs() + INPUT_REFRESH_US, bus.models.nextTransition(nowUs()) ?? Number.POSITIVE_INFINITY);
        step(Math.max(next, nowUs() + 1));
        refreshInputs();
        feedSerial();
        syncPwm();
        out.maybeFlush();
      }
      out.flush();
    },
  };
}
