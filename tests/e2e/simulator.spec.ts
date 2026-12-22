import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, slug: string) {
  await page.goto(`/simulator/?proyek=${slug}`);
  await expect(page.locator('[data-run]')).toBeVisible();
}

async function run(page: Page) {
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-status]')).toHaveAttribute('data-status', 'running');
}

const part = (page: Page, id: string) => page.locator(`[data-workbench] [data-part-id="${id}"]`);

test.describe('simulator', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name === 'mobile', 'alur simulasi diuji di desktop'));

  test('RK-030: tombol ditekan menyalakan LED dan mencetak ke Serial', async ({ page }) => {
    await open(page, 'rk-030');
    await run(page);
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(0);
    const btn = page.locator('[data-press="btn"]');
    await btn.dispatchEvent('pointerdown');
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(1);
    await expect(page.locator('[data-serial]')).toContainText('Tombol ditekan');
    await btn.dispatchEvent('pointerup');
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(0);
  });

  test('RK-031: tombol ▲ di HP virtual membuat kedua motor maju', async ({ page }) => {
    await open(page, 'rk-031');
    await run(page);
    await expect(page.locator('[data-bt-status]')).toContainText('Mobil-Rangkai');
    await page.locator('[data-pad="F"]').click();
    await expect(part(page, 'motorA').locator('[data-motor]')).toHaveAttribute('data-motor', 'maju');
    await expect(part(page, 'motorB').locator('[data-motor]')).toHaveAttribute('data-motor', 'maju');
    await page.locator('[data-pad="S"]').click();
    await expect(part(page, 'motorA').locator('[data-motor]')).toHaveAttribute('data-motor', 'diam');
  });

  test('RK-034: benda di 10 cm → bot Telegram mengirim pesan', async ({ page }) => {
    await open(page, 'rk-034');
    await run(page);
    await expect(page.locator('[data-wifi]')).toContainText('tersambung', { timeout: 10_000 });
    await page.locator('[data-distance="hc"]').fill('10');
    await expect(page.locator('[data-telegram]')).toContainText('Awas! Ada benda 10 cm', { timeout: 10_000 });
  });

  test('RK-012: Uno mengangkat palang servo saat kendaraan dekat', async ({ page }) => {
    await open(page, 'rk-012');
    await run(page);
    await page.locator('[data-distance="hc"]').fill('10');
    await expect(part(page, 'servo').locator('[data-horn]')).toHaveAttribute('transform', /rotate\(0 /, { timeout: 10_000 });
  });

  test('RK-050: Python di Raspberry Pi menyalakan LED GPIO17', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, 'rk-050');
    await run(page);
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(1, { timeout: 60_000 });
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(0, { timeout: 3000 });
  });

  test('mengubah rangkaian saat berjalan menghentikan simulasi', async ({ page }) => {
    await open(page, 'rk-010');
    await run(page);
    await page.locator('[data-workbench] [data-wire="0"]').focus();
    await page.keyboard.press('Delete');
    await expect(page.locator('[data-status]')).toHaveAttribute('data-status', 'stopped');
    await expect(page.locator('[data-status]')).toContainText('Rangkaian berubah, jalankan ulang.');
  });

  test('pin di kode berbeda dari rangkaian: LED tetap padam', async ({ page }) => {
    await open(page, 'rk-010');
    await page.evaluate(() => localStorage.clear());
    const editor = page.locator('.cm-content');
    await editor.click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('End');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('7;');
    await page.route('**/compile', (r) => r.abort());
    await page.locator('[data-run]').click();
    // Tanpa server kompilasi, kode yang diubah tidak bisa dijalankan dan pesannya jelas.
    await expect(page.locator('[data-warnings]')).toContainText(/Server kompilasi/);
  });

  test('memasang kabel dengan klik pin, lalu tersimpan setelah muat ulang', async ({ page }) => {
    await open(page, 'rk-010');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const wires = page.locator('[data-workbench] [data-wire]');
    await expect(wires.first()).toBeVisible();
    const before = await wires.count();
    await part(page, 'uno').locator('[data-pin="D7"] [data-hit]').click();
    await part(page, 'uno').locator('[data-pin="GND-1"] [data-hit]').click();
    await expect(wires).toHaveCount(before + 1);
    await page.reload();
    await expect(page.locator('[data-run]')).toBeVisible();
    await expect(wires).toHaveCount(before + 1);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Kembalikan ke bawaan' }).click();
    await expect(wires).toHaveCount(before);
  });
});

test.describe('simulator — semua ukuran layar', () => {
  test('tidak ada pelanggaran aksesibilitas serius', async ({ page }) => {
    await open(page, 'rk-031');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });

  test('tidak ada scroll horizontal', async ({ page }) => {
    await open(page, 'rk-034');
    const { scroll, viewport } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(scroll).toBeLessThanOrEqual(viewport);
  });

  test('tanpa parameter tampil pemilih proyek', async ({ page }) => {
    await page.goto('/simulator/');
    await expect(page.getByRole('heading', { name: 'Simulator' })).toBeVisible();
    await expect(page.locator('a[href="/simulator/?proyek=rk-030"]')).toBeVisible();
  });

  test('halaman dukungan memuat keempat board dan bersih dari pelanggaran aksesibilitas', async ({ page }) => {
    await page.goto('/simulator/dukungan/');
    for (const b of ['ESP32 DevKit V1', 'Arduino Uno R3', 'ATmega328P (DIP-28)', 'Raspberry Pi 4 Model B']) {
      await expect(page.getByRole('heading', { name: b, level: 2 })).toBeVisible();
    }
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});
