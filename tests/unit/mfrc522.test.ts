// Model chip MFRC522 di level register SPI: urutan yang sama dengan pustaka MFRC522 populer.
import { describe, expect, test } from 'vitest';
import { crcA, Mfrc522 } from '../../src/sim/mfrc522';

const REG = { Command: 0x01, ComIrq: 0x04, DivIrq: 0x05, Error: 0x06, FIFOData: 0x09, FIFOLevel: 0x0a, Control: 0x0c, BitFraming: 0x0d, TxControl: 0x14, CRCResultH: 0x21, CRCResultL: 0x22, Version: 0x37 };
const CMD = { Idle: 0x00, CalcCRC: 0x03, Transceive: 0x0c, SoftReset: 0x0f };

function write(chip: Mfrc522, reg: number, ...values: number[]) {
  chip.select();
  chip.transfer(reg << 1);
  for (const v of values) chip.transfer(v);
  chip.deselect();
}

function read(chip: Mfrc522, reg: number): number {
  chip.select();
  chip.transfer(0x80 | (reg << 1));
  const v = chip.transfer(0);
  chip.deselect();
  return v;
}

/** Mengirim bingkai ke kartu seperti PCD_TransceiveData; mengembalikan jawaban atau undefined bila habis waktu. */
function transceive(chip: Mfrc522, data: number[], lastBits = 0): number[] | undefined {
  write(chip, REG.Command, CMD.Idle);
  write(chip, REG.ComIrq, 0x7f);
  write(chip, REG.FIFOLevel, 0x80);
  write(chip, REG.FIFOData, ...data);
  write(chip, REG.BitFraming, lastBits);
  write(chip, REG.Command, CMD.Transceive);
  write(chip, REG.BitFraming, 0x80 | lastBits);
  const irq = read(chip, REG.ComIrq);
  if (irq & 0x01) return undefined;
  expect(irq & 0x30).not.toBe(0);
  expect(read(chip, REG.Error) & 0x13).toBe(0);
  const n = read(chip, REG.FIFOLevel);
  return Array.from({ length: n }, () => read(chip, REG.FIFOData));
}

function powerUp(): Mfrc522 {
  const chip = new Mfrc522();
  write(chip, REG.Command, CMD.SoftReset);
  write(chip, REG.TxControl, read(chip, REG.TxControl) | 0x03);
  return chip;
}

const UID = [0x7a, 0x3f, 0x21, 0xc4];
const bcc = (uid: number[]) => uid.reduce((a, b) => a ^ b, 0);

describe('MFRC522', () => {
  test('VersionReg membaca 0x92 (MFRC522 v2.0)', () => {
    expect(read(new Mfrc522(), REG.Version)).toBe(0x92);
  });

  test('CRC_A sesuai contoh ISO 14443-3 (HLTA = 50 00 → 57 CD)', () => {
    expect(crcA([0x50, 0x00])).toEqual([0x57, 0xcd]);
  });

  test('perintah CalcCRC menulis hasil ke CRCResultReg dan menyalakan CRCIRq', () => {
    const chip = powerUp();
    write(chip, REG.DivIrq, 0x04);
    write(chip, REG.FIFOLevel, 0x80);
    write(chip, REG.FIFOData, 0x50, 0x00);
    write(chip, REG.Command, CMD.CalcCRC);
    expect(read(chip, REG.DivIrq) & 0x04).toBe(0x04);
    expect([read(chip, REG.CRCResultL), read(chip, REG.CRCResultH)]).toEqual([0x57, 0xcd]);
  });

  test('tanpa kartu REQA habis waktu (TimerIRq)', () => {
    expect(transceive(powerUp(), [0x26], 7)).toBeUndefined();
  });

  test('antena mati: kartu tidak menjawab', () => {
    const chip = new Mfrc522();
    chip.setCard(UID);
    expect(transceive(chip, [0x26], 7)).toBeUndefined();
  });

  test('REQA, antitabrakan, dan SELECT membaca UID kartu', () => {
    const chip = powerUp();
    chip.setCard(UID);
    expect(transceive(chip, [0x26], 7)).toEqual([0x04, 0x00]);
    expect(transceive(chip, [0x93, 0x20])).toEqual([...UID, bcc(UID)]);
    const sel = [0x93, 0x70, ...UID, bcc(UID)];
    expect(transceive(chip, [...sel, ...crcA(sel)])).toEqual([0x08, ...crcA([0x08])]);
  });

  test('kartu READY/ACTIVE yang menerima REQA kembali IDLE tanpa menjawab (ISO 14443-3)', () => {
    const chip = powerUp();
    chip.setCard(UID);
    transceive(chip, [0x26], 7);
    transceive(chip, [0x93, 0x20]);
    const sel = [0x93, 0x70, ...UID, bcc(UID)];
    transceive(chip, [...sel, ...crcA(sel)]);
    // ACTIVE → REQA: diam, kartu kembali IDLE; REQA berikutnya dijawab.
    expect(transceive(chip, [0x26], 7)).toBeUndefined();
    expect(transceive(chip, [0x26], 7)).toEqual([0x04, 0x00]);
    // READY → REQA: diam juga, lalu dijawab lagi.
    expect(transceive(chip, [0x26], 7)).toBeUndefined();
    expect(transceive(chip, [0x26], 7)).toEqual([0x04, 0x00]);
  });

  test('kartu yang di-HALT hanya bangun dengan WUPA', () => {
    const chip = powerUp();
    chip.setCard(UID);
    transceive(chip, [0x26], 7);
    transceive(chip, [0x93, 0x20]);
    const sel = [0x93, 0x70, ...UID, bcc(UID)];
    transceive(chip, [...sel, ...crcA(sel)]);
    expect(transceive(chip, [0x50, 0x00, ...crcA([0x50, 0x00])])).toBeUndefined();
    expect(transceive(chip, [0x26], 7)).toBeUndefined();
    expect(transceive(chip, [0x52], 7)).toEqual([0x04, 0x00]);
  });

  test('kartu berganti: kartu baru langsung menjawab REQA', () => {
    const chip = powerUp();
    chip.setCard(UID);
    transceive(chip, [0x26], 7);
    chip.setCard([1, 2, 3, 4]);
    expect(transceive(chip, [0x26], 7)).toEqual([0x04, 0x00]);
    expect(transceive(chip, [0x93, 0x20])).toEqual([1, 2, 3, 4, bcc([1, 2, 3, 4])]);
  });

  test('ComIrqReg: bit 7 = 0 membersihkan bit yang ditandai', () => {
    const chip = powerUp();
    transceive(chip, [0x26], 7);
    expect(read(chip, REG.ComIrq) & 0x01).toBe(1);
    write(chip, REG.ComIrq, 0x7f);
    expect(read(chip, REG.ComIrq) & 0x7f).toBe(0);
  });

  test('membaca beberapa register dalam satu transaksi SPI', () => {
    const chip = powerUp();
    chip.select();
    chip.transfer(0x80 | (REG.Version << 1));
    const v = chip.transfer(0x80 | (REG.TxControl << 1));
    const tx = chip.transfer(0);
    chip.deselect();
    expect(v).toBe(0x92);
    expect(tx & 0x03).toBe(0x03);
  });
});
