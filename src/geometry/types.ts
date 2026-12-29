export type Voltage = '3V3' | '5V' | 'VIN' | 'none';
/** usb = soket/colokan USB: membawa 5V dan GND sekaligus lewat satu kabel. */
export type PinKind = 'gpio' | 'power' | 'ground' | 'control' | 'nc' | 'usb';

/** Koordinat dalam mm, dari pojok kiri atas part pada tampak atas. */
export interface Point {
  x: number;
  y: number;
}

export interface PinDef {
  id: string;
  label: string;
  at: Point;
  kind: PinKind;
  voltage: Voltage;
  func: string;
  warn?: string;
}

export type PartId =
  | 'esp32-devkit-v1'
  | 'arduino-uno-r3'
  | 'atmega328p-dip28'
  | 'rpi4-b'
  | 'hc-sr04'
  | 'sg90'
  | 'power-rail'
  | 'led-5mm'
  | 'resistor'
  | 'button-6mm'
  | 'buzzer'
  | 'potentiometer'
  | 'l298n'
  | 'tt-motor'
  | 'battery-2x18650'
  | 'power-5v'
  | 'usb-power'
  | 'dht22'
  | 'ldr-module'
  | 'pir'
  | 'lcd-i2c'
  | 'rgb-led'
  | 'seven-seg'
  | 'keypad-4x4'
  | 'joystick'
  | 'relay'
  | 'stepper'
  | 'soil-moisture'
  | 'mq2'
  | 'flame'
  | 'rain'
  | 'water-level'
  | 'ds18b20'
  | 'oled'
  | 'rtc'
  | 'tm1637'
  | 'line-sensor-5'
  | 'rc522';

export interface PartDef {
  id: PartId;
  name: string;
  /** Ukuran dalam mm. */
  size: { w: number; h: number };
  pins: PinDef[];
  /** Asal data geometri dan pin. */
  source: string;
}

/** Pitch header standar 0.1 inci. */
export const PITCH_MM = 2.54;
/** Skala gambar: px per mm. */
export const PX_PER_MM = 10;
