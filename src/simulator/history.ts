/** Riwayat urungkan/ulangi yang tidak mengubah data (setiap langkah membuat objek baru). */
export interface History<T> {
  past: readonly T[];
  present: T;
  future: readonly T[];
  /** Kunci gerakan terakhir; perubahan dengan kunci yang sama digabung ke langkah yang sama. */
  gesture?: string;
}

export const HISTORY_LIMIT = 100;

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

/** Catat nilai baru. `gesture`: perubahan beruntun dari satu tarikan mouse dihitung satu langkah. */
export function record<T>(h: History<T>, next: T, gesture?: string): History<T> {
  if (next === h.present) return h;
  if (gesture !== undefined && gesture === h.gesture) return { ...h, present: next, future: [] };
  const past = [...h.past, h.present].slice(-HISTORY_LIMIT);
  return { past, present: next, future: [], gesture };
}

export function undo<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

export const canUndo = <T>(h: History<T>): boolean => h.past.length > 0;
export const canRedo = <T>(h: History<T>): boolean => h.future.length > 0;
