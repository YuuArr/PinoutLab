import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('halaman proyek RK-012', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/proyek/rk-012/');
  });

  test('judul, meta dan langkah aktif', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Palang pintu otomatis');
    await expect(page.getByRole('navigation', { name: 'Langkah' }).locator('[aria-current="step"]')).toHaveText('1. Komponen');
  });

  test('langkah 1 sampai 5 bisa ditekan dan menandai langkah yang sedang dibaca', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Langkah' });
    for (const [label, id] of [['3. Kode', 'kode'], ['4. Jalankan', 'jalankan'], ['5. Otak-atik', 'otak-atik'], ['2. Rangkaian', 'rangkaian'], ['1. Komponen', 'komponen']]) {
      await nav.getByRole('link', { name: label }).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id}`)).toBeInViewport();
      await expect(nav.locator('[aria-current="step"]')).toHaveText(label);
    }
  });

  test('otak-atik: tombol baris memilih baris itu di penjelasan kode', async ({ page }) => {
    await page.locator('#kode').scrollIntoViewIfNeeded();
    await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' });
    await page.locator('#otak-atik').scrollIntoViewIfNeeded();
    const first = page.locator('[data-pick-line]').first();
    const line = await first.getAttribute('data-pick-line');
    await first.click();
    await expect(page.locator(`button[data-line="${line}"]`)).toBeFocused();
    await expect(page.locator('#kode')).toBeInViewport();
  });

  test('jalankan: panduan Arduino IDE untuk alat asli dan tautan simulator', async ({ page }) => {
    await expect(page.locator('#jalankan')).toContainText('Arduino IDE');
    await expect(page.locator('#jalankan').getByRole('link', { name: 'Buka di simulator' })).toHaveAttribute('href', '/simulator/?proyek=rk-012');
  });

  test('proyek serupa dan konsep tidak ada yang "segera hadir"', async ({ page }) => {
    await expect(page.getByText('segera hadir')).toHaveCount(0);
    await page.getByRole('link', { name: 'Raspberry Pi: servo dengan RPi.GPIO (RK-059)' }).click();
    await expect(page).toHaveURL(/\/proyek\/rk-059\/$/);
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
