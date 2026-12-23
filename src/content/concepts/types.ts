export type ConceptCategory =
  | 'Dasar program'
  | 'Masukan & keluaran'
  | 'Sinyal, sensor & aktuator'
  | 'Komunikasi & IoT'
  | 'Register & bit'
  | 'Python di Raspberry Pi';

export const CATEGORIES: ConceptCategory[] = [
  'Dasar program',
  'Masukan & keluaran',
  'Sinyal, sensor & aktuator',
  'Komunikasi & IoT',
  'Register & bit',
  'Python di Raspberry Pi',
];

export interface Concept {
  /** Potongan URL: /konsep/<slug>/ */
  slug: string;
  title: string;
  category: ConceptCategory;
  minutes: number;
  summary: string;
  /** Paragraf penjelasan. Teks di antara `backtick` tampil sebagai kode. */
  body: string[];
  examples: { label: string; code: string }[];
  pitfalls: string[];
  /** Judul "Konsep terkait" di project.json yang diarahkan ke halaman ini. */
  aliases: string[];
}
