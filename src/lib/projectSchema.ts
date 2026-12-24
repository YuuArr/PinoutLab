import { z } from 'zod';

const partId = z.enum([
  'esp32-devkit-v1',
  'arduino-uno-r3',
  'atmega328p-dip28',
  'rpi4-b',
  'hc-sr04',
  'sg90',
  'power-rail',
  'led-5mm',
  'resistor',
  'button-6mm',
  'buzzer',
  'potentiometer',
  'l298n',
  'tt-motor',
  'battery-2x18650',
  'power-5v',
  'usb-power',
  'dht22',
  'ldr-module',
  'pir',
  'lcd-i2c',
  'rgb-led',
  'seven-seg',
  'keypad-4x4',
  'joystick',
  'relay',
  'stepper',
  'soil-moisture',
  'mq2',
  'flame',
  'rain',
  'water-level',
  'ds18b20',
  'oled',
  'rtc',
  'tm1637',
]);
const point = z.object({ x: z.number(), y: z.number() });
const pinRef = z.object({ part: z.string().min(1), pin: z.string().min(1) });

export const projectMetaSchema = z.object({
  code: z.string().regex(/^RK-\d{3}$/),
  title: z.string().min(1),
  summary: z.string().min(1),
  board: partId,
  level: z.enum(['Pemula', 'Menengah', 'Mahir']),
  minutes: z.number().int().positive(),
  sketchName: z.string().regex(/^[\w-]+\.(ino|py|c)$/),
  /** Proyek dua board: board kedua (id part di circuit.json) dan file kodenya. */
  second: z
    .object({ board: partId, boardId: z.string().min(1), sketchName: z.string().regex(/^[\w-]+\.(ino|py|c)$/) })
    .optional(),
  circuitLabel: z.string().min(1),
  components: z.array(z.string().min(1)).min(1),
  notes: z.array(z.string().min(1)),
  concepts: z.array(z.object({ title: z.string().min(1), minutes: z.number().int().positive(), href: z.string() })),
  variants: z.array(z.object({ title: z.string().min(1), href: z.string() })),
});

export const circuitSchema = z.object({
  parts: z.array(
    z.object({
      id: z.string().min(1),
      type: partId,
      x: z.number(),
      y: z.number(),
      rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
      scale: z.number().positive().optional(),
      props: z.object({ value: z.string().min(1).optional() }).optional(),
    }),
  ),
  wires: z.array(
    z.object({
      from: pinRef,
      to: pinRef,
      color: z.enum(['red', 'black', 'yellow', 'green', 'orange', 'brown', 'blue', 'purple', 'white']),
      via: z.array(point).optional(),
    }),
  ),
});

export const lineNotesSchema = z.array(
  z.object({ line: z.number().int().positive(), why: z.string().min(1), tryIt: z.string().min(1).optional() }),
);

export type ProjectMeta = z.infer<typeof projectMetaSchema>;
export type LineNote = z.infer<typeof lineNotesSchema>[number];
