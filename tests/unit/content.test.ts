import { describe, expect, test } from 'vitest';
import { connectionRows } from '../../src/circuit/resolve';
import { listProjects, loadProject, parseProject, type ProjectFiles } from '../../src/lib/loadProject';
import meta from '../../src/content/projects/rk-012/project.json';
import circuit from '../../src/content/projects/rk-012/circuit.json';
import notes from '../../src/content/projects/rk-012/notes.json';
import sketch from '../../src/content/projects/rk-012/palang_pintu.ino?raw';

const files = () => structuredClone({ meta, circuit, notes: notes as { line: number; why: string; tryIt?: string }[], sketch }) satisfies ProjectFiles;

describe('proyek RK-012', () => {
  test('dimuat dengan meta yang sesuai skema', async () => {
    const p = await loadProject('rk-012');
    expect(p.meta.code).toBe('RK-012');
    expect(p.meta.board).toBe('arduino-uno-r3');
    expect(p.meta.level).toBe('Pemula');
  });

  test('daftar sambungan berisi 10 baris: kabel USB dulu, lalu baris 6 TRIG ke D9 kabel kuning', async () => {
    const rows = connectionRows((await loadProject('rk-012')).circuit);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toMatchObject({ from: 'Adaptor USB 5V (kabel USB)', to: 'Arduino soket USB', colorName: 'Putih' });
    expect(rows[5]).toMatchObject({ from: 'HC-SR04 Trig', to: 'Arduino ~9', colorName: 'Kuning' });
    expect(rows[6]).toMatchObject({ from: 'HC-SR04 Echo', to: 'Arduino ~10' });
    expect(rows[9]).toMatchObject({ from: 'Servo kabel oranye', to: 'Arduino ~6' });
  });

  test('setiap catatan menunjuk baris kode yang tidak kosong', async () => {
    const p = await loadProject('rk-012');
    const lines = p.sketch.split('\n');
    for (const note of p.notes) expect(lines[note.line - 1]?.trim(), `baris ${note.line}`).toBeTruthy();
  });

  test('sketch lengkap: punya fungsi bacaJarak dengan pulseIn dan rumus jarak', async () => {
    const { sketch: src } = await loadProject('rk-012');
    expect(src).toContain('long bacaJarak()');
    expect(src).toContain('pulseIn(ECHO, HIGH');
    expect(src).toContain('0.0343 / 2');
    expect(src.split('\n')[11]).toBe('  if (cm > 0 && cm < 20) {');
  });

  test('pin yang tidak ada membuat proyek gagal dimuat dengan pesan berisi path', () => {
    const bad = files();
    bad.circuit.wires[4].to.pin = 'D99';
    expect(() => parseProject(bad, 'src/content/projects/rk-012')).toThrow(/rk-012.*D99|D99.*rk-012/s);
  });

  test('catatan untuk baris di luar sketch ditolak', () => {
    const bad = files();
    bad.notes.push({ line: 999, why: 'x' });
    expect(() => parseProject(bad, 'src/content/projects/rk-012')).toThrow(/999/);
  });

  test('mobil yang memakai part bukan motor ditolak dengan pesan jelas', () => {
    const bad = files() as ReturnType<typeof files> & { circuit: { car?: unknown } };
    bad.circuit.car = { track: 'oval', left: 'servo', right: 'hc' };
    expect(() => parseProject(bad, 'src/content/projects/rk-012')).toThrow(/mobil.*"servo".*tt-motor/s);
  });

  test('mobil dengan lintasan yang tidak dikenal ditolak', () => {
    const bad = files() as ReturnType<typeof files> & { circuit: { car?: unknown } };
    bad.circuit.car = { track: 'bulan', left: 'a', right: 'b' };
    expect(() => parseProject(bad, 'x')).toThrow(/track/);
  });

  test('meta dengan kode salah format ditolak', () => {
    const bad = files();
    bad.meta.code = 'rk12';
    expect(() => parseProject(bad, 'x')).toThrow();
  });

  test('listProjects memuat RK-012', async () => {
    expect((await listProjects()).map((p) => p.slug)).toContain('rk-012');
  });
});

describe('RK-012 — perilaku sketch (temuan review)', () => {
  test('pembacaan 0 (tidak ada pantulan) tidak membuka palang', async () => {
    const { sketch: src } = await loadProject('rk-012');
    expect(src).toContain('if (cm > 0 && cm < 20) {');
  });

  test('palang hanya ditutup di cabang else, dan ada jeda antar-pengukuran', async () => {
    const lines = (await loadProject('rk-012')).sketch.split('\n');
    const close = lines.findIndex((l) => l.includes('palang.write(0)'));
    expect(lines[close - 1].trim()).toBe('} else {');
    expect(lines).toContain('  delay(60);');
  });

  test('catatan servo tidak mengaitkan Servo library dengan pin PWM', async () => {
    const { notes: ns, sketch: src } = await loadProject('rk-012');
    const attachLine = src.split('\n').findIndex((l) => l.includes('palang.attach(6)')) + 1;
    const why = ns.find((n) => n.line === attachLine)?.why ?? '';
    expect(why).toMatch(/pin digital mana pun/);
    expect(why).not.toMatch(/berarti pin ini mendukung PWM\.$/);
  });

  test('catatan baris if menjelaskan arti hasil 0', async () => {
    const { notes: ns } = await loadProject('rk-012');
    expect(ns.find((n) => n.line === 12)?.why).toMatch(/hasilnya 0/);
  });
});
