// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { runGuide } from '../../src/lib/runGuide';

describe('panduan menjalankan di alat asli', () => {
  test('ESP32 dengan Telegram menyebut library yang harus dipasang', () => {
    const g = runGuide('esp32-devkit-v1', 'bel.ino', '#include <WiFi.h>\n#include <UniversalTelegramBot.h>\n');
    expect(g.libraries).toEqual([expect.stringContaining('UniversalTelegramBot')]);
    expect(g.steps.join(' ')).toContain('DOIT ESP32 DEVKIT V1');
  });

  test('library bawaan seperti Servo.h tidak perlu dipasang', () => {
    expect(runGuide('arduino-uno-r3', 'palang.ino', '#include <Servo.h>').libraries).toEqual([]);
  });

  test('ATmega328P memakai nama file proyek di perintah avrdude', () => {
    const g = runGuide('atmega328p-dip28', 'kedip_register.c', '');
    expect(g.steps.join(' ')).toContain('flash:w:kedip_register.hex:i');
  });

  test('Raspberry Pi menjalankan file Python dengan python3', () => {
    expect(runGuide('rpi4-b', 'kedip.py', '').steps.join(' ')).toContain('python3 kedip.py');
  });
});
