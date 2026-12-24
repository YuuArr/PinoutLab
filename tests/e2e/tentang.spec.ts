import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('halaman tentang', () => {
  test('bisa dibuka dari menu, menampilkan pembuat dan kontak, bebas pelanggaran aksesibilitas serius', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Utama' }).getByRole('link', { name: 'Tentang' }).click();
    await expect(page).toHaveURL(/\/tentang\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rangkai dibuat oleh Yudis Jalu Wicaksono.');
    await expect(page.getByRole('link', { name: 'github.com/YuuArr' })).toHaveAttribute('href', 'https://github.com/YuuArr');
    await expect(page.getByRole('link', { name: /linkedin\.com/ })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});
