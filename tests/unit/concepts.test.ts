// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { CATEGORIES, CONCEPTS, conceptFor, getConcept } from '../../src/content/concepts';
import { listProjects } from '../../src/lib/loadProject';

describe('halaman konsep', () => {
  test('setiap "Konsep terkait" di semua proyek punya halaman konsep', async () => {
    const missing: string[] = [];
    for (const p of await listProjects()) {
      for (const c of p.meta.concepts) if (!conceptFor(c.title)) missing.push(`${p.meta.code}: ${c.title}`);
    }
    expect(missing).toEqual([]);
  });

  test('slug unik, alias tidak dipakai dua konsep, kategori dikenal', () => {
    const slugs = CONCEPTS.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const aliases = CONCEPTS.flatMap((c) => c.aliases);
    expect(new Set(aliases).size).toBe(aliases.length);
    for (const c of CONCEPTS) {
      expect(CATEGORIES, c.slug).toContain(c.category);
      expect(c.slug).toMatch(/^[a-z0-9-]+$/);
      expect(c.body.length, c.slug).toBeGreaterThan(0);
      expect(c.examples.length, c.slug).toBeGreaterThan(0);
    }
  });

  test('backtick di teks selalu berpasangan supaya kode tampil benar', () => {
    for (const c of CONCEPTS) {
      for (const t of [...c.body, ...c.pitfalls]) expect((t.match(/`/g) ?? []).length % 2, `${c.slug}: ${t}`).toBe(0);
    }
  });

  test('contoh Telegram tidak berisi token asli', () => {
    const code = getConcept('bot-telegram')!.examples.map((e) => e.code).join('\n');
    expect(code).toContain('TOKEN_BOT_ANDA');
    expect(code).not.toMatch(/\d{8,10}:[A-Za-z0-9_-]{30,}/);
  });
});
