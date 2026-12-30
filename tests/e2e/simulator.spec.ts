import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { compile } from '../../compiler/compile.mjs';
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, slug: string) {
  await page.goto(`/simulator/?proyek=${slug}`);
  await expect(page.locator('[data-run]')).toBeVisible();
}

async function run(page: Page) {
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-status]')).toHaveAttribute('data-status', 'running');
}

/** Ganti dua karakter terakhir di baris pertama editor ("8;" pada RK-010). */
async function editFirstLine(page: Page, text: string) {
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(text);
}

const part = (page: Page, id: string) => page.locator(`[data-workbench] [data-part-id="${id}"]`);

test.describe('simulator', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name === 'mobile', 'alur simulasi diuji di desktop'));

  test('RK-122: dua board, keypad di Uno mengirim perintah ke ESP32 lewat Serial', async ({ page }) => {
    await open(page, 'rk-122');
    await expect(page.locator('[data-tab]')).toHaveCount(2);
    await page.locator('[data-tab="1"]').click();
    await expect(page.locator('.cm-content')).toContainText('Serial2.begin');
    await run(page);
    await page.waitForTimeout(1500);
    const key = page.locator('[data-key="kp:A"]');
    await key.dispatchEvent('pointerdown');
    await page.waitForTimeout(300);
    await key.dispatchEvent('pointerup');
    await expect(page.locator('[data-serial=""]')).toContainText('RELAY 1', { timeout: 10_000 });
    await expect(page.locator('[data-serial="-2"]')).toContainText('Perintah: RELAY 1', { timeout: 10_000 });
  });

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

  test('RK-030: adaptor USB dicabut → board tidak menyala dan muncul petunjuk daya', async ({ page }) => {
    await open(page, 'rk-030');
    await part(page, 'usb').click();
    await page.keyboard.press('Delete');
    await expect(part(page, 'usb')).toHaveCount(0);
    await page.locator('[data-run]').click();
    await expect(page.getByText(/ESP32 belum mendapat daya/).first()).toBeVisible({ timeout: 15_000 });
    const btn = page.locator('[data-press="btn"]');
    await btn.dispatchEvent('pointerdown');
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(0);
  });

  test('RK-031: tombol ▲ di HP virtual membuat kedua roda maju', async ({ page }) => {
    await open(page, 'rk-031');
    await run(page);
    await expect(page.locator('[data-bt-status]')).toContainText('Mobil-Rangkai');
    await page.locator('[data-pad="F"]').click();
    await expect(part(page, 'motorA').locator('[data-motor]')).toHaveAttribute('data-motor', 'maju');
    // Motor kanan terpasang cermin, porosnya berputar balik saat roda maju.
    await expect(part(page, 'motorB').locator('[data-motor]')).toHaveAttribute('data-motor', 'mundur');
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

  test('RK-146: Browser HP membuka halaman ESP32 dan tombolnya menyalakan LED', async ({ page }) => {
    await open(page, 'rk-146');
    await run(page);
    const web = page.frameLocator('[data-browser-frame]');
    await expect(web.locator('body')).toContainText('Status: MATI', { timeout: 15_000 });
    await expect(page.locator('[data-browser-status]')).toHaveText('200 · text/html');
    await web.getByRole('link', { name: 'Nyalakan' }).click();
    await expect(web.locator('body')).toContainText('Status: NYALA');
    await expect(page.locator('[data-browser-url]')).toHaveValue('/on');
    await expect(part(page, 'led1').locator('[data-led-glow]')).toHaveCount(1);
    await page.locator('[data-browser-url]').fill('/apa');
    await page.locator('[data-browser-url]').press('Enter');
    await expect(web.locator('body')).toContainText('Halaman tidak ditemukan');
    await expect(page.locator('[data-browser-status]')).toContainText('404');
  });

  test('RK-147: halaman mengambil data DHT22 dengan fetch() lewat penerjemah', async ({ page }) => {
    await open(page, 'rk-147');
    await editFirstLine(page, 'h> // diubah');
    await run(page);
    await expect(page.locator('[data-status]')).toContainText('penerjemah');
    const web = page.frameLocator('[data-browser-frame]');
    await expect(web.locator('#suhu')).toHaveText(/^\d+\.\d$/, { timeout: 15_000 });
    await expect(web.locator('#waktu')).toContainText('Diperbarui');
  });

  test('RK-148: slider di Browser HP memutar servo lewat access point', async ({ page }) => {
    await open(page, 'rk-148');
    await run(page);
    await expect(page.locator('[data-browser]')).toContainText('192.168.4.1', { timeout: 15_000 });
    const web = page.frameLocator('[data-browser-frame]');
    await web.locator('input[type=range]').fill('30');
    await expect(page.locator('[data-serial]').first()).toContainText('Servo ke 30', { timeout: 10_000 });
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

  test('file simulator gagal dimuat (sesaat setelah deploy) → halaman memuat ulang sendiri', async ({ page }) => {
    let failures = 0;
    // Gagalkan file komponen Simulator dua kali (muat pertama dan coba ulang Astro), lalu izinkan.
    await page.route(/\/_astro\/Simulator\.[^/]*\.js/, (route) => (failures++ < 2 ? route.abort() : route.continue()));
    await page.goto('/simulator/?proyek=rk-030');
    await expect(page.locator('[data-run]')).toBeVisible({ timeout: 15_000 });
    expect(failures).toBeGreaterThanOrEqual(3);
  });

  test('tanpa server kompilasi: kode yang diubah dijalankan penerjemah di browser', async ({ page }) => {
    await open(page, 'rk-010');
    await page.evaluate(() => localStorage.clear());
    await editFirstLine(page, '8 ;');
    await page.route('**/compile', (r) => r.abort());
    await page.locator('[data-run]').click();
    await expect(page.locator('[data-status]')).toHaveAttribute('data-status', 'running');
    await expect(page.locator('[data-status]')).toContainText('penerjemah');
    // LED luar di pin 8 tetap berkedip.
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(1);
    await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(0);
  });

  test('tanpa server kompilasi: kesalahan kode ditunjukkan dengan nomor baris', async ({ page }) => {
    await open(page, 'rk-010');
    await page.evaluate(() => localStorage.clear());
    await editFirstLine(page, '8');
    await page.locator('[data-run]').click();
    await expect(page.locator('[data-warnings]')).toContainText(/titik koma/);
    await expect(page.locator('[data-status]')).not.toHaveAttribute('data-status', 'running');
  });

  test('Kembalikan ke bawaan membersihkan pesan kesalahan dan Serial Monitor', async ({ page }) => {
    await open(page, 'rk-030');
    await page.evaluate(() => localStorage.clear());
    await run(page);
    const btn = page.locator('[data-press="btn"]');
    await btn.dispatchEvent('pointerdown');
    await expect(page.locator('[data-serial]')).toContainText('Tombol ditekan');
    await btn.dispatchEvent('pointerup');
    await page.locator('[data-stop]').click();
    await editFirstLine(page, '4');
    await page.locator('[data-run]').click();
    await expect(page.locator('[data-warnings]')).toContainText(/titik koma/);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Kembalikan ke bawaan' }).click();
    await expect(page.locator('[data-warnings]')).toHaveCount(0);
    await expect(page.locator('[data-serial]')).not.toContainText('Tombol');
  });

  test('?server= dipakai untuk kode yang diubah; pin di kode beda dari rangkaian → LED luar tetap padam', async ({ page }) => {
    test.setTimeout(120_000);
    const SERVER = 'https://rangkai-test.example';
    const blink = readFileSync('src/content/projects/rk-010/blink.ino', 'utf8');
    const edited = blink.replace('LED_LUAR = 8;', 'LED_LUAR = 7;');
    // Server kompilasi palsu yang memakai compiler sungguhan, di proses tes.
    const requests: string[] = [];
    await page.route(`${SERVER}/compile`, async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' } });
      const { board, source } = route.request().postDataJSON() as { board: string; source: string };
      requests.push(source);
      const r = await compile(board, source);
      const body = r.ok ? { ok: true, format: r.format, data: Buffer.from(r.data).toString('base64'), hash: r.hash } : r;
      return route.fulfill({ status: r.ok ? 200 : 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    });

    await page.goto(`/simulator/?proyek=rk-010&server=${encodeURIComponent(SERVER)}`);
    await expect(page.locator('[data-server]')).toContainText('rangkai-test.example');
    await page.evaluate(() => localStorage.removeItem('rangkai:proyek:rk-010'));
    const editor = page.locator('.cm-content');
    await editor.click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('End');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('7;');
    await run(page);
    expect(requests[0]).toContain('LED_LUAR = 7;');

    // LED L (D13) di board tetap berkedip, LED luar di D8 tidak pernah menyala.
    await expect(part(page, 'uno').locator('[data-led="D13"]')).toHaveAttribute('fill', '#FFB020', { timeout: 5000 });
    for (let i = 0; i < 6; i++) {
      await expect(part(page, 'led').locator('[data-led-glow]')).toHaveCount(0);
      await page.waitForTimeout(400);
    }

    // Alamat tersimpan untuk kunjungan berikutnya, dan bisa dilupakan.
    await page.goto('/simulator/?proyek=rk-010');
    await expect(page.locator('[data-server]')).toBeVisible();
    await page.getByRole('link', { name: 'lupakan' }).click();
    await expect(page.locator('[data-run]')).toBeVisible();
    await expect(page.locator('[data-server]')).toHaveCount(0);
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

  test('mobil remote: tombol Maju di HP menggerakkan mobil di arena', async ({ page }) => {
    await open(page, 'rk-137');
    const arena = page.locator('.sim-arena-svg');
    await expect(page.locator('[data-track-pick]')).toBeEnabled();
    const startX = Number(await arena.getAttribute('data-car-x'));
    await run(page);
    await expect(page.locator('[data-track-pick]')).toBeDisabled();
    await expect(page.locator('[data-pad="F"]')).toBeEnabled();
    await page.locator('[data-pad="F"]').click();
    await expect.poll(async () => Number(await arena.getAttribute('data-car-x')), { timeout: 10_000 }).toBeGreaterThan(startX + 20);
    const results = await new AxeBuilder({ page }).include('.sim-arena').analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });

  test('papan kerja bisa diperbesar, diperkecil, digeser, dan dikembalikan pas', async ({ page }) => {
    await open(page, 'rk-012');
    const board = page.locator('[data-workbench]');
    const width = async () => Number((await board.getAttribute('viewBox'))!.split(' ')[2]);
    const left = async () => Number((await board.getAttribute('viewBox'))!.split(' ')[0]);
    const fit = await width();
    await page.getByRole('button', { name: 'Perbesar papan' }).click();
    expect(await width()).toBeLessThan(fit);
    await page.getByRole('button', { name: 'Perkecil papan' }).click();
    await page.getByRole('button', { name: 'Perkecil papan' }).click();
    expect(await width()).toBeGreaterThan(fit);
    const box = (await board.boundingBox())!;
    const x0 = await left();
    await page.mouse.move(box.x + 6, box.y + 6);
    await page.mouse.down();
    await page.mouse.move(box.x + 106, box.y + 6, { steps: 5 });
    await page.mouse.up();
    expect(await left()).toBeLessThan(x0);
    await page.getByRole('button', { name: 'Pas di layar' }).click();
    expect(await width()).toBe(fit);
  });

  test('RK-031: mobil RC Bluetooth bergerak maju di arena', async ({ page }) => {
    await open(page, 'rk-031');
    const arena = page.locator('.sim-arena-svg');
    const startX = Number(await arena.getAttribute('data-car-x'));
    await run(page);
    await page.locator('[data-pad="F"]').click();
    await expect.poll(async () => Number(await arena.getAttribute('data-car-x')), { timeout: 10_000 }).toBeGreaterThan(startX + 20);
  });

  test('RK-141: pencapit otomatis mengantar kaleng ke zona', async ({ page }) => {
    await open(page, 'rk-141');
    await run(page);
    await expect(page.locator('[data-arena-result]')).toContainText('Selesai', { timeout: 20_000 });
  });

  test('RK-140: tombol capit muncul di panel HP', async ({ page }) => {
    await open(page, 'rk-140');
    await run(page);
    await page.locator('[data-pad="C"]').click();
    await expect(page.locator('.sim-arena-svg [data-gripper]')).toBeVisible();
  });

  test('kabel bisa dibengkokkan, titik beloknya dihapus, dan semua bisa diurungkan', async ({ page }) => {
    await open(page, 'rk-012');
    const wire = page.locator('[data-workbench] [data-wire="0"]');
    const bendCount = async () => (await wire.locator('path').last().getAttribute('d'))!.split('L').length - 1;
    const before = await bendCount();
    // Titik tengah badan kabel dalam koordinat layar.
    const mid = await wire.evaluate((g) => {
      const path = g.querySelectorAll('path')[g.querySelectorAll('path').length - 1] as SVGPathElement;
      const p = path.getPointAtLength(path.getTotalLength() / 2);
      const m = path.getScreenCTM()!;
      return { x: p.x * m.a + m.e, y: p.y * m.d + m.f };
    });
    await expect(page.locator('[data-undo]')).toBeDisabled();
    await page.mouse.move(mid.x, mid.y);
    await page.mouse.down();
    await page.mouse.move(mid.x + 30, mid.y + 40, { steps: 6 });
    await page.mouse.up();
    expect(await bendCount()).toBe(before + 1);
    // Kabel yang dipilih menampilkan pegangan untuk setiap titik belok.
    const handles = page.locator('[data-workbench] [data-bend]');
    await expect(handles).toHaveCount(before);
    await page.locator('[data-undo]').click();
    expect(await bendCount()).toBe(before);
    await page.locator('[data-redo]').click();
    expect(await bendCount()).toBe(before + 1);
    await page.keyboard.press('Control+z');
    expect(await bendCount()).toBe(before);
    await page.keyboard.press('Control+y');
    expect(await bendCount()).toBe(before + 1);
    await wire.focus();
    // Klik ganda pegangan yang paling dekat dengan titik tarikan menghapus titik belok itu.
    const boxes = await handles.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
    const near = boxes.reduce((a, b) => (Math.hypot(b.x - mid.x - 30, b.y - mid.y - 40) < Math.hypot(a.x - mid.x - 30, a.y - mid.y - 40) ? b : a));
    await page.mouse.dblclick(near.x, near.y);
    expect(await bendCount()).toBe(before);
  });

  test('Serial Monitor menampilkan aktivitas pin dan bisa disembunyikan; kontrol ada di bawah papan', async ({ page }) => {
    await open(page, 'rk-010');
    await run(page);
    const serial = page.locator('[data-serial]');
    await expect(serial).toContainText('D8 dijadikan OUTPUT · ke LED 5 mm (led)', { timeout: 10_000 });
    await expect(serial).toContainText('D8 → HIGH');
    await expect(serial.locator('.sim-pinlog').first()).toBeVisible();
    await page.locator('[data-pinlog-toggle]').uncheck();
    await expect(serial).not.toContainText('D8');
    await page.locator('[data-pinlog-toggle]').check();
    await expect(serial).toContainText('D8 → HIGH');
    // Panel kontrol dan Serial Monitor berada di kolom papan, tidak di bawah kode.
    await expect(page.locator('.sim-left .sim-panels [data-serial]')).toHaveCount(1);
    const results = await new AxeBuilder({ page }).include('.sim-panels').analyze();
    expect(results.violations).toEqual([]);
  });

  test('RK-142: kartu di panel ditempel ke RC522 lalu UID tampil di Serial', async ({ page }) => {
    await open(page, 'rk-142');
    await run(page);
    await expect(page.locator('[data-serial]')).toContainText('Firmware Version: 0x92', { timeout: 10_000 });
    const card = page.locator('[data-card="rfid:1"]');
    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-serial]')).toContainText('UID: 7A 3F 21 C4', { timeout: 10_000 });
    await expect(page.locator('[data-serial]')).toContainText('Akses diterima');
    await expect(part(page, 'rfid').locator('[data-rfid-card="Kartu A"]')).toHaveAttribute('data-rfid-read', '1');
    const results = await new AxeBuilder({ page }).include('.sim-cards').analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });

  test('RK-149: data absen tetap ada saat simulasi dijalankan ulang, lalu bisa dihapus', async ({ page }) => {
    await open(page, 'rk-149');
    const serial = page.locator('[data-serial]');
    const memory = page.locator('[data-memory]');
    await run(page);
    await expect(serial).toContainText('Data tersimpan: 0 absen', { timeout: 15_000 });
    await page.locator('[data-card="rfid:1"]').click();
    await expect(serial).toContainText('Absen #1: Andi (hadir 1 kali)', { timeout: 10_000 });
    await expect(memory).toContainText('hadir0');
    await page.locator('[data-stop]').click();
    await run(page);
    await expect(serial).toContainText('Data tersimpan: 1 absen', { timeout: 15_000 });
    await page.locator('[data-stop]').click();
    await page.locator('[data-memory-clear]').click();
    await expect(memory).toContainText('Preferences masih kosong');
    await run(page);
    await expect(serial).toContainText('Data tersimpan: 0 absen', { timeout: 15_000 });
  });

  test('RK-151: parkir pintar menampilkan slot kosong di LCD dan Browser HP', async ({ page }) => {
    await open(page, 'rk-151');
    await run(page);
    await expect(page.locator('[data-serial]')).toContainText('Total mobil masuk sejauh ini: 0', { timeout: 15_000 });
    const web = page.frameLocator('[data-browser-frame]');
    await expect(web.locator('h1')).toHaveText('Parkir Pintar', { timeout: 15_000 });
  });

  test('RK-139: robot sumo menang melawan robot bawaan', async ({ page }) => {
    await open(page, 'rk-139');
    await run(page);
    await expect(page.locator('.sim-arena-svg')).toHaveAttribute('data-result', 'menang', { timeout: 20_000 });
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
