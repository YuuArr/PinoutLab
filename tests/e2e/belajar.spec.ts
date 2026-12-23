import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('jalur belajar', () => {
  test('beranda dan menu mengarah ke jalur belajar keempat board', async ({ page }) => {
    await page.goto('/');
    await page.locator('#jalur').getByRole('link', { name: 'Arduino Uno' }).click();
    await expect(page).toHaveURL(/\/belajar\/uno\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jalur belajar Arduino Uno');
    await page.goto('/belajar/');
    await expect(page.locator('[data-path-card]')).toHaveCount(4);
  });

  test('jalur Uno: tahap berurutan, tandai selesai, lalu lanjut ke proyek berikutnya', async ({ page }) => {
    await page.goto('/belajar/uno/');
    await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('LED & output');
    const steps = page.locator('[data-done-slug]');
    await expect(steps).toHaveCount(25);
    await expect(steps.first()).toContainText('LED berkedip');
    await expect(page.locator('[data-next-link]')).toHaveText('Mulai: RK-010 LED berkedip');

    await page.locator('[data-next-link]').click();
    await expect(page).toHaveURL(/\/proyek\/rk-010\/$/);
    await expect(page.getByRole('heading', { name: 'Proyek ke-1 dari 25' })).toBeVisible();
    const mark = page.locator('[data-mark-done]');
    await mark.click();
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('link', { name: /RK-014 Lampu lalu lintas →/ }).click();
    await expect(page).toHaveURL(/\/proyek\/rk-014\/$/);
    await expect(page.locator('[data-mark-done]')).toHaveAttribute('aria-pressed', 'false');

    await page.goto('/belajar/uno/');
    await expect(steps.first()).toHaveAttribute('data-done', '');
    await expect(steps.first()).toContainText('✓ selesai');
    await expect(page.locator('[data-progress-text]')).toHaveText('1 dari 25 proyek selesai');
    await expect(page.locator('[data-next-link]')).toHaveText('Lanjutkan: RK-014 Lampu lalu lintas');

    await page.goto('/proyek/rk-010/');
    await page.locator('[data-mark-done]').click();
    await page.goto('/belajar/');
    await expect(page.locator('[data-path-card="uno"] [data-progress-text]')).toHaveText('0 dari 25 proyek selesai');
  });

  test('halaman jalur bersih dari pelanggaran aksesibilitas serius', async ({ page }) => {
    for (const url of ['/belajar/', '/belajar/esp32/', '/proyek/rk-066/']) {
      await page.goto(url);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'), url).toEqual([]);
    }
  });
});

test.describe('halaman konsep', () => {
  test('konsep di halaman proyek menuju halaman konsep, lalu kembali ke proyek', async ({ page }) => {
    await page.goto('/proyek/rk-032/');
    await page.getByRole('link', { name: 'PWM dan duty cycle' }).click();
    await expect(page).toHaveURL(/\/konsep\/pwm\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('PWM dan duty cycle');
    await expect(page.locator('pre').first()).toBeVisible();
    await page.getByRole('link', { name: /RK-032/ }).click();
    await expect(page).toHaveURL(/\/proyek\/rk-032\/$/);
  });

  test('daftar konsep tampil per kategori dan bersih dari pelanggaran aksesibilitas serius', async ({ page }) => {
    await page.goto('/konsep/');
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(6);
    for (const url of ['/konsep/', '/konsep/register-ddr-port-pin/']) {
      await page.goto(url);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'), url).toEqual([]);
    }
  });
});

test.describe('topik di beranda', () => {
  test('kotak topik bisa ditekan dan menampilkan proyek dari semua board', async ({ page }) => {
    await page.goto('/');
    const boxes = page.locator('#jalur ol a');
    await expect(boxes).toHaveCount(6);
    await boxes.filter({ hasText: 'Sensor' }).click();
    await expect(page).toHaveURL(/\/belajar\/topik\/sensor\/$/);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Arduino Uno', 'ESP32', 'ATmega328P', 'Raspberry Pi 4']);
    await page.getByRole('link', { name: 'Motor & servo →' }).click();
    await expect(page.getByRole('link', { name: /Radar ultrasonik/ })).toBeVisible();
  });
});
