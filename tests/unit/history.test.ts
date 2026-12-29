import { describe, expect, test } from 'vitest';
import { canRedo, canUndo, createHistory, HISTORY_LIMIT, record, redo, undo } from '../../src/simulator/history';

describe('riwayat urungkan', () => {
  test('urungkan dan ulangi bergerak maju-mundur, perubahan baru membuang masa depan', () => {
    let h = createHistory('a');
    expect(canUndo(h)).toBe(false);
    h = record(h, 'b');
    h = record(h, 'c');
    h = undo(h);
    expect(h.present).toBe('b');
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present).toBe('c');
    h = undo(undo(h));
    expect(h.present).toBe('a');
    expect(undo(h)).toBe(h);
    h = record(h, 'd');
    expect(canRedo(h)).toBe(false);
    expect(undo(h).present).toBe('a');
  });

  test('perubahan dengan kunci gerakan yang sama digabung jadi satu langkah', () => {
    let h = createHistory('a');
    h = record(h, 'a1', 'drag-1');
    h = record(h, 'a2', 'drag-1');
    h = record(h, 'a3', 'drag-1');
    expect(h.present).toBe('a3');
    expect(undo(h).present).toBe('a');
    h = record(h, 'b', 'drag-2');
    expect(undo(h).present).toBe('a3');
    // Setelah urungkan, gerakan dengan kunci lama tidak lagi menggabung.
    const back = record(undo(h), 'x', 'drag-2');
    expect(undo(back).present).toBe('a3');
  });

  test('riwayat dibatasi supaya memori tidak terus bertambah', () => {
    let h = createHistory(0);
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) h = record(h, i);
    expect(h.past.length).toBe(HISTORY_LIMIT);
  });

  test('nilai yang sama tidak menambah langkah', () => {
    const h = createHistory('a');
    expect(record(h, 'a')).toBe(h);
  });
});
