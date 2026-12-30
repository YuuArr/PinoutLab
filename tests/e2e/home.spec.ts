import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('beranda', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('judul utama dan 4 kartu board', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Rakit. Kode. Jalankan.');
    await expect(page.locator('[data-board-card]')).toHaveCount(4);
  });

  test('pin D2 di ilustrasi hero menjelaskan fungsinya', async ({ page }) => {
    const title = page.locator('[data-hero] [data-pin="R-D2"] > title');
    await expect(title).toContainText('LED biru onboard');
  });

  test('daftar proyek berkelompok: buka kelompok Sensor jarak lalu menuju RK-012', async ({ page }) => {
    await expect(page.getByRole('link', { name: /Palang pintu otomatis/ })).toBeHidden();
    await page.locator('[data-group="jarak"] > summary').click();
    await page.getByRole('link', { name: /Palang pintu otomatis/ }).click();
    await expect(page).toHaveURL(/\/proyek\/rk-012\/?$/);
  });

  test('pencarian menyaring daftar proyek', async ({ page }) => {
    const search = page.getByLabel('Alat apa yang diminta?');
    await search.fill('palang pintu');
    await expect(page.locator('[data-project]:visible')).toHaveCount(1);
    await search.fill('zzz tidak ada');
    await expect(page.locator('[data-project]:visible')).toHaveCount(0);
    await expect(page.getByText('Belum ada proyek yang cocok')).toBeVisible();
  });

  test('filter board dan modul menyaring proyek dan membuka kelompoknya', async ({ page }) => {
    await page.locator('[data-filter-board="rpi4-b"]').click();
    await expect(page.locator('[data-filter-board="rpi4-b"]')).toHaveAttribute('aria-pressed', 'true');
    const visible = page.locator('[data-project]:visible');
    expect(await visible.count()).toBeGreaterThan(5);
    for (const b of await visible.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.board))) expect(b).toBe('rpi4-b');
    await page.locator('[data-filter-tag="jarak"]').click();
    expect(await visible.count()).toBeGreaterThan(0);
    for (const t of await visible.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.tags))) expect(t).toContain('jarak');
    await page.locator('[data-filter-board=""]').click();
    await page.locator('[data-filter-tag=""]').click();
    await expect(page.locator('[data-project]:visible')).toHaveCount(0);
  });

  test('tidak ada pelanggaran aksesibilitas serius', async ({ page }) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  test('tidak ada scroll horizontal', async ({ page }) => {
    const { scroll, viewport } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(scroll).toBeLessThanOrEqual(viewport);
  });
});
