import { DASAR } from './dasar';
import { IO } from './io';
import { KOMUNIKASI } from './komunikasi';
import { PYTHON } from './python';
import { REGISTER } from './register';
import { MODUL } from './modul';
import { SINYAL } from './sinyal';
import type { Concept } from './types';

export { CATEGORIES, type Concept, type ConceptCategory } from './types';

export const CONCEPTS: Concept[] = [...DASAR, ...IO, ...SINYAL, ...KOMUNIKASI, ...MODUL, ...REGISTER, ...PYTHON];

const BY_ALIAS = new Map(CONCEPTS.flatMap((c) => c.aliases.map((a) => [a, c] as const)));

/** Halaman konsep untuk judul "Konsep terkait" di project.json, atau undefined bila belum ada. */
export function conceptFor(title: string): Concept | undefined {
  return BY_ALIAS.get(title);
}

export function getConcept(slug: string): Concept | undefined {
  return CONCEPTS.find((c) => c.slug === slug);
}
