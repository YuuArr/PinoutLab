import { loadDone, setDone } from './progress';

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const slugsOf = (el: HTMLElement) => (el.dataset.slugs ?? '').split(' ').filter(Boolean);

/** Menerapkan progres tersimpan ke elemen halaman jalur belajar dan halaman proyek. */
export function applyProgress(root: ParentNode = document): void {
  const done = loadDone(storage());
  for (const el of root.querySelectorAll<HTMLElement>('[data-done-slug]')) {
    const isDone = done.has(el.dataset.doneSlug!);
    el.toggleAttribute('data-done', isDone);
    const mark = el.querySelector<HTMLElement>('[data-done-mark]');
    if (mark) mark.textContent = isDone ? '✓ selesai' : '';
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-progress]')) {
    const slugs = slugsOf(el);
    const n = slugs.filter((s) => done.has(s)).length;
    const text = el.querySelector<HTMLElement>('[data-progress-text]');
    if (text) text.textContent = `${n} dari ${slugs.length} proyek selesai`;
    const bar = el.querySelector<HTMLElement>('[data-progress-bar]');
    if (bar) bar.style.width = `${slugs.length ? (100 * n) / slugs.length : 0}%`;
    el.setAttribute('aria-valuenow', String(n));
  }
  for (const a of root.querySelectorAll<HTMLAnchorElement>('[data-next-link]')) {
    const slugs = slugsOf(a);
    const next = slugs.find((s) => !done.has(s));
    a.hidden = next === undefined;
    if (next) {
      a.href = `/proyek/${next}/`;
      const titles = JSON.parse(a.dataset.titles ?? '{}') as Record<string, string>;
      a.textContent = `${slugs.some((s) => done.has(s)) ? 'Lanjutkan' : 'Mulai'}: ${titles[next] ?? next}`;
    }
  }
  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-mark-done]')) {
    const isDone = done.has(btn.dataset.markDone!);
    btn.setAttribute('aria-pressed', String(isDone));
    btn.textContent = isDone ? '✓ Sudah selesai' : 'Tandai proyek ini selesai';
  }
}

export function initProgress(): void {
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-mark-done]')) {
    btn.addEventListener('click', () => {
      setDone(storage(), btn.dataset.markDone!, btn.getAttribute('aria-pressed') !== 'true');
      applyProgress();
    });
  }
  applyProgress();
}
