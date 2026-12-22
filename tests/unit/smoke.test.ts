import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

describe('token gaya', () => {
  test('tokens.css mendefinisikan warna aksen tembaga', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    expect(css).toContain('--c-accent: #B4532A');
  });
});
