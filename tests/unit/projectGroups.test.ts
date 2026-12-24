// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { listProjects } from '../../src/lib/loadProject';
import { groupProjects, projectGroup, projectTags } from '../../src/lib/projectGroups';

describe('pengelompokan proyek', () => {
  it('setiap proyek masuk tepat satu kelompok, tidak ada yang hilang', async () => {
    const projects = await listProjects();
    const groups = groupProjects(projects);
    expect(groups.reduce((n, g) => n + g.projects.length, 0)).toBe(projects.length);
  });

  it('kelompok utama mengikuti modul paling penting', async () => {
    const bySlug = Object.fromEntries((await listProjects()).map((p) => [p.slug, p]));
    expect(projectGroup(bySlug['rk-012'])).toBe('jarak');
    expect(projectGroup(bySlug['rk-111'])).toBe('tampilan');
    expect(projectGroup(bySlug['rk-121'])).toBe('iot');
    expect(projectGroup(bySlug['rk-010'])).toBe('led');
    expect(projectTags(bySlug['rk-012'])).toEqual(expect.arrayContaining(['jarak', 'motor']));
  });

  it('tidak ada kelompok yang terlalu besar', async () => {
    for (const g of groupProjects(await listProjects())) expect(g.projects.length, g.group.id).toBeLessThanOrEqual(30);
  });
});
