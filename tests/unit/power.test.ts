import { describe, expect, test } from 'vitest';
import type { Circuit, PinRef, PlacedPart } from '../../src/circuit/types';
import { SimBus } from '../../src/sim/bus';
import { buildNetlist } from '../../src/sim/netlist';
import { isBoardPowered, powerHint } from '../../src/sim/power';
import { validateWiring } from '../../src/sim/validate';
import { listProjects, loadProject } from '../../src/lib/loadProject';
import { withUsb } from './power';

const r = (part: string, pin: string): PinRef => ({ part, pin });
const w = (a: PinRef, b: PinRef) => ({ from: a, to: b, color: 'red' as const });
const P = (id: string, type: PlacedPart['type']): PlacedPart => ({ id, type, x: 0, y: 0 });
const powered = (c: Circuit, id: string) => isBoardPowered(c, id, buildNetlist(c));

describe('daya board', () => {
  test('Uno, ESP32 dan Pi tanpa sumber daya tidak menyala', () => {
    expect(powered({ parts: [P('uno', 'arduino-uno-r3')], wires: [] }, 'uno')).toBe(false);
    expect(powered({ parts: [P('esp', 'esp32-devkit-v1')], wires: [] }, 'esp')).toBe(false);
    expect(powered({ parts: [P('pi', 'rpi4-b')], wires: [] }, 'pi')).toBe(false);
  });

  test('adaptor USB yang dicolokkan ke soket board menyalakannya', () => {
    for (const [id, type] of [['uno', 'arduino-uno-r3'], ['esp', 'esp32-devkit-v1'], ['pi', 'rpi4-b']] as const) {
      expect(powered(withUsb({ parts: [P(id, type)], wires: [] }), id)).toBe(true);
    }
  });

  test('adaptor USB yang tidak dicolokkan tidak menyalakan board', () => {
    expect(powered({ parts: [P('uno', 'arduino-uno-r3'), P('usb', 'usb-power')], wires: [] }, 'uno')).toBe(false);
  });

  test('Uno: 5V teregulasi ke pin 5V, atau baterai 7,4V ke Vin; keduanya perlu GND', () => {
    const psu = (to: string, gnd = true): Circuit => ({
      parts: [P('uno', 'arduino-uno-r3'), P('psu', 'power-5v')],
      wires: [w(r('psu', '5V'), r('uno', to)), ...(gnd ? [w(r('psu', 'GND'), r('uno', 'GND-1'))] : [])],
    });
    expect(powered(psu('5V'), 'uno')).toBe(true);
    expect(powered(psu('5V', false), 'uno')).toBe(false);
    const bat = (to: string): Circuit => ({
      parts: [P('uno', 'arduino-uno-r3'), P('bat', 'battery-2x18650')],
      wires: [w(r('bat', 'P'), r('uno', to)), w(r('bat', 'N'), r('uno', 'GND-1'))],
    });
    expect(powered(bat('VIN'), 'uno')).toBe(true);
    // 7,4V ke pin 5V merusak board: tidak dihitung sebagai daya.
    expect(powered(bat('5V'), 'uno')).toBe(false);
  });

  test('ESP32 menerima 5V atau baterai di VIN; Pi hanya 5V di pin 5V', () => {
    const esp: Circuit = {
      parts: [P('esp', 'esp32-devkit-v1'), P('bat', 'battery-2x18650')],
      wires: [w(r('bat', 'P'), r('esp', 'L-VIN')), w(r('bat', 'N'), r('esp', 'L-GND'))],
    };
    expect(powered(esp, 'esp')).toBe(true);
    const pi = (src: 'power-5v' | 'battery-2x18650'): Circuit => {
      const [hi, lo] = src === 'power-5v' ? ['5V', 'GND'] : ['P', 'N'];
      return { parts: [P('pi', 'rpi4-b'), P('s', src)], wires: [w(r('s', hi), r('pi', 'P2')), w(r('s', lo), r('pi', 'P6'))] };
    };
    expect(powered(pi('power-5v'), 'pi')).toBe(true);
    expect(powered(pi('battery-2x18650'), 'pi')).toBe(false);
  });

  test('pin 5V board tanpa daya tidak memberi tegangan ke komponen', () => {
    const c: Circuit = {
      parts: [P('uno', 'arduino-uno-r3'), P('pot', 'potentiometer')],
      wires: [w(r('uno', '5V'), r('pot', '3')), w(r('uno', 'GND-1'), r('pot', '1')), w(r('pot', 'W'), r('uno', 'A0'))],
    };
    const off = new SimBus(c, 'uno');
    const on = new SimBus(withUsb(c), 'uno');
    expect(off.boardPowered()).toBe(false);
    expect(on.boardPowered()).toBe(true);
    expect(on.volts('5V', 0)).toBeCloseTo(5, 1);
    expect(off.volts('5V', 0)).toBe(0);
  });

  test('aturan no-power memberi petunjuk cara menyalakan board', () => {
    const warns = validateWiring({ parts: [P('esp', 'esp32-devkit-v1')], wires: [] });
    expect(warns.map((x) => x.rule)).toEqual(['no-power']);
    expect(warns[0].message).toBe(powerHint('esp32-devkit-v1'));
    expect(warns[0].message).toMatch(/adaptor USB/);
    expect(warns[0].refs).toEqual([r('esp', 'USB')]);
  });

  test('setiap proyek contoh punya board yang mendapat daya', async () => {
    for (const { slug } of await listProjects()) {
      const p = await loadProject(slug);
      expect(validateWiring(p.circuit).map((x) => x.rule), slug).not.toContain('no-power');
    }
  });
});
