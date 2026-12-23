// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { listProjects, loadProject } from '../../src/lib/loadProject';
import { validateWiring } from '../../src/sim/validate';
import { checkSource } from '../../src/sim/interp';
import { COMPILE_BOARD } from '../../src/sim/boards';

const UNO = ['rk-025', 'rk-026', 'rk-027', 'rk-028', 'rk-029', 'rk-072', 'rk-073', 'rk-080', 'rk-081', 'rk-082', 'rk-083', 'rk-014', 'rk-015', 'rk-016', 'rk-017', 'rk-018', 'rk-019', 'rk-020', 'rk-021', 'rk-022', 'rk-023', 'rk-024'];
const ESP32 = ['rk-066', 'rk-067', 'rk-068', 'rk-032', 'rk-033', 'rk-035', 'rk-036', 'rk-037', 'rk-038', 'rk-039', 'rk-074', 'rk-075', 'rk-084', 'rk-085', 'rk-086', 'rk-087', 'rk-088', 'rk-089', 'rk-090', 'rk-091', 'rk-092', 'rk-093'];
const SERVO = new Set(['rk-019', 'rk-021', 'rk-029', 'rk-037', 'rk-075', 'rk-083', 'rk-089']);

describe('proyek tambahan Uno dan ESP32', () => {
  test.each([...UNO, ...ESP32])('%s dimuat, rangkaiannya aman, dan kodenya bisa dijalankan penerjemah', async (slug) => {
    expect((await listProjects()).map((p) => p.slug)).toContain(slug);
    const p = await loadProject(slug);
    expect(p.meta.board).toBe(UNO.includes(slug) ? 'arduino-uno-r3' : 'esp32-devkit-v1');
    const rules = validateWiring(p.circuit).map((w) => w.rule);
    // Servo kecil dari pin 5V hanya diberi catatan, sama seperti RK-012.
    expect(rules).toEqual(SERVO.has(slug) ? ['servo-from-board'] : []);
    expect(checkSource(COMPILE_BOARD[p.meta.board]!, p.sketch)).toEqual([]);
    expect(p.notes.length).toBeGreaterThanOrEqual(4);
  });

  test('kode proyek tidak ada yang kembar', async () => {
    const codes = (await listProjects()).map((p) => p.meta.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  test('RK-038 memakai token contoh, bukan token asli', async () => {
    expect((await loadProject('rk-038')).sketch).toContain('"TOKEN_BOT_ANDA"');
  });
});
