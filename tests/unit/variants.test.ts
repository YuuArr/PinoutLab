// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { listProjects } from '../../src/lib/loadProject';
import { resolveVariant, resolveVariants } from '../../src/lib/variants';

describe('proyek untuk board lain', () => {
  test('setiap varian tertaut ke proyek lain yang ada', async () => {
    const projects = await listProjects();
    const bySlug = new Map(projects.map((p) => [p.slug, p]));
    const problems: string[] = [];
    for (const p of projects) {
      for (const v of p.meta.variants) {
        const r = resolveVariant(p.meta.code, v);
        if (!r) { problems.push(`${p.meta.code}: belum tertaut "${v.title}"`); continue; }
        const target = bySlug.get(r.href.replace(/^\/proyek\/|\/$/g, ''));
        if (!target) problems.push(`${p.meta.code}: tujuan tidak ada ${r.href}`);
        else if (target.slug === p.slug) problems.push(`${p.meta.code}: menaut ke dirinya sendiri`);
        const code = /\(RK-\d{3}\)/.exec(r.title)?.[0];
        if (target && code && code !== `(${target.meta.code})`) problems.push(`${p.meta.code}: judul ${code} beda dengan tujuan ${target.meta.code}`);
      }
    }
    expect(problems).toEqual([]);
  });

  test('setiap proyek punya minimal satu saran "Coba ubah" untuk langkah Otak-atik', async () => {
    const without = (await listProjects()).filter((p) => !p.notes.some((n) => n.tryIt)).map((p) => p.meta.code);
    expect(without).toEqual([]);
  });

  test('tujuan ganda hanya tampil sekali', () => {
    const r = resolveVariants('RK-999', [
      { title: 'A (RK-010)', href: '#' },
      { title: 'B', href: '/proyek/rk-010/' },
      { title: 'tanpa kode', href: '#' },
    ]);
    expect(r).toEqual([{ title: 'A (RK-010)', href: '/proyek/rk-010/' }]);
  });
});
