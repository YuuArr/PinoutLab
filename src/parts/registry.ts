import { arduinoUnoR3 } from '../boards/arduinoUnoR3';
import { atmega328pDip28 } from '../boards/atmega328pDip';
import { esp32DevkitV1 } from '../boards/esp32DevkitV1';
import { rpi4b } from '../boards/rpi4b';
import { battery2x18650, button6mm, buzzer, l298n, led5mm, potentiometer, power5v, resistor, ttMotor, usbPower } from './basic';
import { hcsr04 } from './hcsr04';
import { ds18b20, flame, lineSensor5, mq2, oled, rain, rtc, soilMoisture, tm1637, waterLevel } from './modules2';
import { dht22, joystick, keypad4x4, lcdI2c, ldrModule, pir, relay, rgbLed, sevenSeg, stepper } from './modules';
import { powerRail } from './powerRail';
import { rc522 } from './rc522';
import { sg90 } from './sg90';
import type { PartDef, PartId, PinDef } from '../geometry/types';

export class UnknownPinError extends Error {
  constructor(
    public readonly partId: string,
    public readonly pinId: string,
  ) {
    super(`Part "${partId}" tidak punya pin "${pinId}".`);
    this.name = 'UnknownPinError';
  }
}

const PARTS: Record<PartId, PartDef> = {
  'esp32-devkit-v1': esp32DevkitV1,
  'arduino-uno-r3': arduinoUnoR3,
  'atmega328p-dip28': atmega328pDip28,
  'rpi4-b': rpi4b,
  'hc-sr04': hcsr04,
  sg90,
  'power-rail': powerRail,
  'led-5mm': led5mm,
  resistor,
  'button-6mm': button6mm,
  buzzer,
  potentiometer,
  l298n,
  'tt-motor': ttMotor,
  'battery-2x18650': battery2x18650,
  'power-5v': power5v,
  'usb-power': usbPower,
  dht22,
  'ldr-module': ldrModule,
  pir,
  'lcd-i2c': lcdI2c,
  'rgb-led': rgbLed,
  'seven-seg': sevenSeg,
  'keypad-4x4': keypad4x4,
  joystick,
  relay,
  stepper,
  'soil-moisture': soilMoisture,
  mq2,
  flame,
  rain,
  'water-level': waterLevel,
  ds18b20,
  oled,
  rtc,
  tm1637,
  'line-sensor-5': lineSensor5,
  rc522,
};

export function getPart(id: PartId): PartDef {
  const part = PARTS[id];
  if (!part) throw new Error(`Part "${id}" belum terdaftar.`);
  return part;
}

export function findPin(part: PartDef, pinId: string): PinDef {
  const pin = part.pins.find((p) => p.id === pinId);
  if (!pin) throw new UnknownPinError(part.id, pinId);
  return pin;
}
