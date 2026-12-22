import { describe, expect, test } from 'vitest';
import { buildNetlist, resolveLevels, type Driver } from '../../src/sim/netlist';
import type { Circuit, PinRef } from '../../src/circuit/types';

const ref = (part: string, pin: string): PinRef => ({ part, pin });
const wire = (a: PinRef, b: PinRef) => ({ from: a, to: b, color: 'red' as const });
const P = (id: string, type: Circuit['parts'][number]['type'], value?: string) => ({ id, type, x: 0, y: 0, ...(value ? { props: { value } } : {}) });

describe('buildNetlist', () => {
  test('lubang rail + menjadi satu net, begitu juga rail −', () => {
    const n = buildNetlist({ parts: [P('rail', 'power-rail')], wires: [] });
    expect(n.netOf(ref('rail', 'P+0'))).toBe(n.netOf(ref('rail', 'P+11')));
    expect(n.netOf(ref('rail', 'N-0'))).toBe(n.netOf(ref('rail', 'N-5')));
    expect(n.netOf(ref('rail', 'P+0'))).not.toBe(n.netOf(ref('rail', 'N-0')));
  });

  test('kabel menyatukan dua pin menjadi satu net', () => {
    const c: Circuit = { parts: [P('esp', 'esp32-devkit-v1'), P('led', 'led-5mm')], wires: [wire(ref('esp', 'R-D4'), ref('led', 'A'))] };
    const n = buildNetlist(c);
    expect(n.netOf(ref('esp', 'R-D4'))).toBe(n.netOf(ref('led', 'A')));
    expect(n.nets[n.netOf(ref('led', 'A'))]).toHaveLength(2);
  });

  test('resistor menjadi sisi berbiaya antara dua net, bukan penyatu', () => {
    const c: Circuit = {
      parts: [P('esp', 'esp32-devkit-v1'), P('r', 'resistor', '220 Ω'), P('led', 'led-5mm')],
      wires: [wire(ref('esp', 'R-D4'), ref('r', '1')), wire(ref('r', '2'), ref('led', 'A'))],
    };
    const n = buildNetlist(c);
    expect(n.netOf(ref('esp', 'R-D4'))).not.toBe(n.netOf(ref('led', 'A')));
    expect(n.resistorEdges).toContainEqual([n.netOf(ref('esp', 'R-D4')), n.netOf(ref('led', 'A'))]);
  });

  test('tombol: pasangan dalam selalu tersambung; 1 ke 2 hanya saat ditekan', () => {
    const c: Circuit = { parts: [P('btn', 'button-6mm')], wires: [] };
    const lepas = buildNetlist(c);
    expect(lepas.netOf(ref('btn', '1a'))).toBe(lepas.netOf(ref('btn', '1b')));
    expect(lepas.netOf(ref('btn', '1a'))).not.toBe(lepas.netOf(ref('btn', '2a')));
    const tekan = buildNetlist(c, new Set(['btn']));
    expect(tekan.netOf(ref('btn', '1a'))).toBe(tekan.netOf(ref('btn', '2b')));
  });
});

describe('resolveLevels', () => {
  const ledCircuit: Circuit = {
    parts: [P('esp', 'esp32-devkit-v1'), P('r', 'resistor', '220 Ω'), P('led', 'led-5mm')],
    wires: [wire(ref('esp', 'R-D4'), ref('r', '1')), wire(ref('r', '2'), ref('led', 'A')), wire(ref('led', 'K'), ref('esp', 'R-GND'))],
  };

  test('anoda LED lewat resistor mengikuti level GPIO', () => {
    const n = buildNetlist(ledCircuit);
    const gpio: Driver = { net: n.netOf(ref('esp', 'R-D4')), level: 1, kind: 'signal' };
    const gnd: Driver = { net: n.netOf(ref('esp', 'R-GND')), level: 0, kind: 'rail' };
    const lv = resolveLevels(n, [gpio, gnd]);
    expect(lv.get(n.netOf(ref('led', 'A')))?.level).toBe(1);
    expect(lv.get(n.netOf(ref('led', 'A')))?.driver).toBe(gpio);
    expect(lv.get(n.netOf(ref('led', 'K')))?.level).toBe(0);
  });

  test('pull-up 10k ke 3V3 bernilai 1, menjadi 0 saat tombol ke GND ditekan', () => {
    const c: Circuit = {
      parts: [P('esp', 'esp32-devkit-v1'), P('r', 'resistor', '10 kΩ'), P('btn', 'button-6mm')],
      wires: [
        wire(ref('esp', 'R-3V3'), ref('r', '1')),
        wire(ref('r', '2'), ref('esp', 'R-D18')),
        wire(ref('esp', 'R-D18'), ref('btn', '1a')),
        wire(ref('btn', '2a'), ref('esp', 'R-GND')),
      ],
    };
    const drivers = (n: ReturnType<typeof buildNetlist>): Driver[] => [
      { net: n.netOf(ref('esp', 'R-3V3')), level: 1, kind: 'rail' },
      { net: n.netOf(ref('esp', 'R-GND')), level: 0, kind: 'rail' },
    ];
    const lepas = buildNetlist(c);
    expect(resolveLevels(lepas, drivers(lepas)).get(lepas.netOf(ref('esp', 'R-D18')))?.level).toBe(1);
    const tekan = buildNetlist(c, new Set(['btn']));
    expect(resolveLevels(tekan, drivers(tekan)).get(tekan.netOf(ref('esp', 'R-D18')))?.level).toBe(0);
  });

  test('pembagi 1k/2k: titik tengah mengikuti ECHO', () => {
    const c: Circuit = {
      parts: [P('hc', 'hc-sr04'), P('r1', 'resistor', '1 kΩ'), P('r2', 'resistor', '2 kΩ'), P('esp', 'esp32-devkit-v1')],
      wires: [
        wire(ref('hc', 'ECHO'), ref('r1', '1')),
        wire(ref('r1', '2'), ref('esp', 'R-D18')),
        wire(ref('esp', 'R-D18'), ref('r2', '1')),
        wire(ref('r2', '2'), ref('esp', 'R-GND')),
      ],
    };
    const n = buildNetlist(c);
    const gnd: Driver = { net: n.netOf(ref('esp', 'R-GND')), level: 0, kind: 'rail' };
    const echo = (level: 0 | 1): Driver => ({ net: n.netOf(ref('hc', 'ECHO')), level, kind: 'signal' });
    expect(resolveLevels(n, [echo(1), gnd]).get(n.netOf(ref('esp', 'R-D18')))?.level).toBe(1);
    expect(resolveLevels(n, [echo(0), gnd]).get(n.netOf(ref('esp', 'R-D18')))?.level).toBe(0);
  });

  test('net tanpa driver mengambang (tidak ada di hasil)', () => {
    const n = buildNetlist(ledCircuit);
    expect(resolveLevels(n, []).get(n.netOf(ref('led', 'A')))).toBeUndefined();
  });
});
