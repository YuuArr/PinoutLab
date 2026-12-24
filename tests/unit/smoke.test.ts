import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

describe('token gaya', () => {
  test('tokens.css mendefinisikan aksen hijau kokpit dan layar terang', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    expect(css).toContain('--c-accent: #5BE37A');
    expect(css).toContain('--c-screen: #E6ECE7');
  });
});
