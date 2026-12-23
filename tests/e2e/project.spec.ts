import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('halaman proyek RK-012', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/proyek/rk-012/');
  });

  test('judul, meta dan langkah aktif', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Palang pintu otomatis');
    await expect(page.getByRole('navigation', { name: 'Langkah' }).locator('[aria-current="step"]')).toHaveText('2. Rangkaian');
  });

  test('tabel sambungan berisi 10 baris, diawali kabel USB daya', async ({ page }) => {
    await expect(page.locator('[data-connections] tbody tr')).toHaveCount(10);
    await expect(page.locator('[data-connections] tbody tr').nth(0)).toContainText('Adaptor USB');
    await expect(page.locator('[data-connections] tbody tr').nth(5)).toContainText('HC-SR04 Trig');
  });

  test('gambar rangkaian punya 10 kabel dan label aksesibel', async ({ page }) => {
    const svg = page.getByRole('img', { name: /Rangkaian: Arduino Uno/ });
    await expect(svg.locator('[data-wire]')).toHaveCount(10);
  });

  test('klik baris kode 13 menampilkan penjelasannya', async ({ page }) => {
    await page.locator('[data-line="13"]').scrollIntoViewIfNeeded();
    await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' });
    await page.locator('[data-line="13"]').click();
    await expect(page.getByText('Memutar servo ke 90°, artinya palang terangkat.')).toBeVisible();
  });

  test('tombol simulator membuka proyek ini di simulator', async ({ page }) => {
    await expect(page.locator('[data-simulator-link]')).toHaveAttribute('href', '/simulator/?proyek=rk-012');
  });

  test('tidak ada scroll horizontal', async ({ page }) => {
    const { scroll, viewport } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(scroll).toBeLessThanOrEqual(viewport);
  });

  test('tidak ada pelanggaran aksesibilitas serius', async ({ page }) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});
