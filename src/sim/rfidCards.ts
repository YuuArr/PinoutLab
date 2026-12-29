/** Kartu RFID tiruan yang bisa ditempelkan ke RC522 dari panel Masukan. Nilai masukan = indeks + 1. */
export interface RfidCard {
  name: string;
  uid: readonly number[];
}

export const RFID_CARDS: readonly RfidCard[] = [
  { name: 'Kartu A', uid: [0x7a, 0x3f, 0x21, 0xc4] },
  { name: 'Kartu B', uid: [0x93, 0x5e, 0x0b, 0x1d] },
  { name: 'Gantungan kunci', uid: [0xe4, 0x12, 0x8a, 0x60] },
  { name: 'Kartu asing', uid: [0x2b, 0xc9, 0x77, 0x05] },
];

/** UID dalam heksadesimal huruf besar dipisah spasi, seperti cetakan contoh pustaka MFRC522. */
export const uidText = (uid: readonly number[]) => uid.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
