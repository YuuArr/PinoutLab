import { describe, expect, test } from 'vitest';
import { SharedInputs, createInputBuffer } from '../../src/sim/sharedInputs';

describe('SharedInputs (SharedArrayBuffer UI ⇄ worker)', () => {
  const ids = ['btn', 'hc', 'pot'];

  test('byte Serial dan Bluetooth terbaca berurutan di sisi worker', () => {
    const sab = createInputBuffer();
    const ui = new SharedInputs(sab, ids);
    const worker = new SharedInputs(sab, ids);
    ui.push('serial', 'ab');
    ui.push('bt', 'F');
    expect(worker.available('serial')).toBe(2);
    expect([worker.read('serial'), worker.read('serial'), worker.read('serial')]).toEqual([97, 98, -1]);
    expect(worker.read('bt')).toBe(70);
  });

  test('ring buffer berputar tanpa kehilangan data', () => {
    const sab = createInputBuffer();
    const ui = new SharedInputs(sab, ids);
    const worker = new SharedInputs(sab, ids);
    for (let i = 0; i < 3000; i++) {
      ui.push('serial', 'xy');
      expect(worker.read('serial')).toBe(120);
      expect(worker.read('serial')).toBe(121);
    }
  });

  test('tombol, slider, dan pesan Telegram', () => {
    const sab = createInputBuffer();
    const ui = new SharedInputs(sab, ids);
    const worker = new SharedInputs(sab, ids);
    expect(worker.value('hc')).toBeUndefined();
    ui.setPressed('btn', true);
    ui.setValue('hc', 12.5);
    expect([...worker.pressed()]).toEqual(['btn']);
    expect(worker.value('hc')).toBe(12.5);
    ui.pushTelegram({ text: '/status', chat: '123', from: 'Budi' });
    ui.pushTelegram({ text: 'halo', chat: '123', from: 'Budi' });
    expect(worker.telegramCount()).toBe(2);
    expect(worker.telegramPeek()).toEqual({ text: '/status', chat: '123', from: 'Budi' });
    worker.telegramPop();
    expect(worker.telegramPeek()?.text).toBe('halo');
    ui.setPressed('btn', false);
    expect(worker.pressed().size).toBe(0);
  });

  test('permintaan HTTP dari browser HP diantre utuh, termasuk teks berbaris banyak', () => {
    const sab = createInputBuffer();
    const ui = new SharedInputs(sab, ids);
    const worker = new SharedInputs(sab, ids);
    expect(worker.httpCount()).toBe(0);
    expect(ui.pushHttp({ id: 1, method: 'GET', path: '/led', args: [['state', 'on']] })).toBe(true);
    ui.pushHttp({ id: 2, method: 'POST', path: '/simpan', args: [['plain', 'baris 1\nbaris 2']] });
    expect(worker.httpCount()).toBe(2);
    expect(worker.httpPeek()).toEqual({ id: 1, method: 'GET', path: '/led', args: [['state', 'on']] });
    worker.httpPop();
    expect(worker.httpPeek()?.args[0][1]).toBe('baris 1\nbaris 2');
    worker.httpPop();
    expect(worker.httpPeek()).toBeUndefined();
  });
});
