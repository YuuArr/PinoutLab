// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { listProjects, loadProject } from '../../src/lib/loadProject';
import { PATHS, TOPICS, pathProjects, positionOf, stagesOfTopic } from '../../src/lib/learningPath';
import { PROGRESS_KEY, loadDone, setDone } from '../../src/lib/progress';

describe('jalur belajar', () => {
  test('setiap proyek ada tepat satu kali, di jalur board-nya sendiri', async () => {
    const slugs = (await listProjects()).map((p) => p.slug).sort();
    const inPaths = PATHS.flatMap(pathProjects);
    expect([...inPaths].sort()).toEqual(slugs);
    for (const path of PATHS) {
      for (const slug of pathProjects(path)) expect((await loadProject(slug)).meta.board, slug).toBe(path.board);
    }
  });

  test('di dalam satu tahap, proyek Pemula selalu sebelum Menengah dan Mahir', async () => {
    const rank = { Pemula: 0, Menengah: 1, Mahir: 2 } as const;
    for (const path of PATHS) {
      for (const stage of path.stages) {
        const levels = await Promise.all(stage.projects.map(async (s) => rank[(await loadProject(s)).meta.level]));
        expect(levels, `${path.slug} / ${stage.title}`).toEqual([...levels].sort((a, b) => a - b));
      }
    }
  });

  test('posisi proyek: urutan, tahap, sebelum dan berikutnya', () => {
    const first = positionOf('rk-010')!;
    expect(first).toMatchObject({ index: 1, total: 34, prev: undefined, next: 'rk-014' });
    expect(first.path.slug).toBe('uno');
    expect(first.stage.title).toBe('LED & output');
    const last = positionOf('rk-122')!;
    expect(last).toMatchObject({ index: 34, total: 34, prev: 'rk-121', next: undefined });
    expect(last.stage.title).toBe('Modul & dua board');
    expect(positionOf('rk-999')).toBeUndefined();
  });
});

describe('progres belajar di browser', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
  };

  test('menandai dan membatalkan proyek selesai', () => {
    const store = memory();
    setDone(store, 'rk-014', true);
    setDone(store, 'rk-010', true);
    expect([...loadDone(store)]).toEqual(['rk-010', 'rk-014']);
    setDone(store, 'rk-014', false);
    expect([...loadDone(store)]).toEqual(['rk-010']);
    expect(store.data.get(PROGRESS_KEY)).toBe('["rk-010"]');
  });

  test('data rusak, isi aneh, atau penyimpanan diblokir tidak membuat halaman error', () => {
    const store = memory();
    store.setItem(PROGRESS_KEY, '{rusak');
    expect(loadDone(store).size).toBe(0);
    store.setItem(PROGRESS_KEY, '[1, "rk-010", null]');
    expect([...loadDone(store)]).toEqual(['rk-010']);
    const blocked = { getItem: () => { throw new Error('diblokir'); }, setItem: () => { throw new Error('diblokir'); } };
    expect(loadDone(blocked).size).toBe(0);
    expect([...setDone(blocked, 'rk-010', true)]).toEqual(['rk-010']);
    expect(loadDone(undefined).size).toBe(0);
  });
});

describe('topik di beranda', () => {
  test('setiap topik punya proyek dan setiap tahap masuk satu topik yang dikenal', () => {
    const ids = TOPICS.map((t) => t.id);
    for (const path of PATHS) for (const st of path.stages) expect(ids, `${path.slug} / ${st.title}`).toContain(st.topic);
    for (const t of TOPICS) expect(stagesOfTopic(t.id).length, t.id).toBeGreaterThan(0);
  });

  test('Bluetooth hanya ESP32, Sensor mencakup keempat board', () => {
    expect(stagesOfTopic('bluetooth').map((g) => g.path.slug)).toEqual(['esp32']);
    expect(stagesOfTopic('sensor').map((g) => g.path.slug)).toEqual(['uno', 'esp32', 'atmega328p', 'rpi']);
  });
});
