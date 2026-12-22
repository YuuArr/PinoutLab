import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import notes from '../../src/content/projects/rk-012/notes.json';
import sketch from '../../src/content/projects/rk-012/palang_pintu.ino?raw';
import { CodeExplainer } from '../../src/components/CodeExplainer';

const setup = (initialLine?: number) =>
  render(<CodeExplainer filename="palang_pintu.ino" source={sketch} notes={notes} initialLine={initialLine} />);

const line = (n: number) => document.querySelector(`[data-line="${n}"]`) as HTMLElement;

describe('CodeExplainer', () => {
  test('baris yang punya penjelasan adalah tombol', () => {
    setup();
    expect(line(1).tagName).toBe('BUTTON');
  });

  test('baris kosong dan } tanpa penjelasan bukan tombol dan bukan target Tab', () => {
    setup();
    expect(line(4).tagName).not.toBe('BUTTON');
    expect(line(17).tagName).not.toBe('BUTTON');
    expect(line(4).getAttribute('tabindex')).toBeNull();
  });

  test('klik baris 12 menampilkan penjelasan dan saran coba ubah', async () => {
    setup();
    await userEvent.click(line(12));
    expect(screen.getByText(/Kalau jarak lebih dari 0 dan kurang dari 20 cm/)).toBeTruthy();
    expect(screen.getByText(/Coba ubah/)).toBeTruthy();
    expect(line(12).getAttribute('aria-pressed')).toBe('true');
  });

  test('klik baris tanpa penjelasan tidak mengubah pilihan', async () => {
    setup(12);
    await userEvent.click(line(4));
    expect(line(12).getAttribute('aria-pressed')).toBe('true');
  });

  test('panah bawah dari baris 12 memilih baris 13, panah atas kembali', async () => {
    setup();
    await userEvent.click(line(12));
    await userEvent.keyboard('{ArrowDown}');
    expect(line(13).getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(line(13));
    await userEvent.keyboard('{ArrowUp}');
    expect(line(12).getAttribute('aria-pressed')).toBe('true');
  });

  test('panah atas dari baris 18 melompati baris tanpa penjelasan', async () => {
    setup();
    await userEvent.click(line(18));
    await userEvent.keyboard('{ArrowUp}');
    expect(line(16).getAttribute('aria-pressed')).toBe('true');
  });

  test('panel penjelasan diumumkan pembaca layar', () => {
    setup();
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain('Baris');
  });
});

describe('CodeExplainer — nama aksesibel', () => {
  test('nama tombol baris memuat teks yang terlihat (nomor dan kode)', () => {
    setup();
    const btn = line(2);
    expect(btn.getAttribute('aria-label')).toBeNull();
    expect(btn.textContent).toContain('Baris 2');
    expect(btn.textContent).toContain('Servo palang;');
  });
});
