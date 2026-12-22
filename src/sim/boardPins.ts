import { arduinoUnoR3 } from '../boards/arduinoUnoR3';
import { atmega328pDip28 } from '../boards/atmega328pDip';
import { esp32DevkitV1 } from '../boards/esp32DevkitV1';
import { rpi4b } from '../boards/rpi4b';

/** GPIO ESP32 → id pin DevKit V1, dari teks fungsi "GPIOnn …". */
const ESP32: Map<number, string> = new Map(
  esp32DevkitV1.pins.flatMap((p) => {
    const m = /^GPIO(\d+)/.exec(p.func);
    return m ? [[Number(m[1]), p.id] as const] : [];
  }),
);

/** Nomor pin Arduino Uno (0–13, A0–A5 = 14–19) → id pin. */
export function unoPinId(n: number): string | undefined {
  if (n >= 0 && n <= 13) return `D${n}`;
  if (n >= 14 && n <= 19) return `A${n - 14}`;
  return undefined;
}

/** Port/bit AVR → id pin DIP-28, dari label "PB5 SCK" dsb. */
const ATMEGA: Map<string, string> = new Map(
  atmega328pDip28.pins.flatMap((p) => {
    const m = /^P([BCD])(\d)/.exec(p.label);
    return m ? [[`${m[1]}${m[2]}`, p.id] as const] : [];
  }),
);

/** Nomor BCM Raspberry Pi → id pin header fisik. */
const RPI: Map<number, string> = new Map(
  rpi4b.pins.flatMap((p) => {
    const m = /^GPIO(\d+)/.exec(p.label);
    return m ? [[Number(m[1]), p.id] as const] : [];
  }),
);

export const esp32PinId = (gpio: number): string | undefined => ESP32.get(gpio);
export const atmegaPinId = (port: 'B' | 'C' | 'D', bit: number): string | undefined => ATMEGA.get(`${port}${bit}`);
export const rpiPinId = (bcm: number): string | undefined => RPI.get(bcm);
export const rpiBoardToBcm = (physical: number): number | undefined => {
  for (const [bcm, id] of RPI) if (id === `P${physical}`) return bcm;
  return undefined;
};
/** GPIO ESP32 yang hanya bisa input. */
export const ESP32_INPUT_ONLY = new Set([34, 35, 36, 39]);
