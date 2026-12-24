/*
  bayaz/client: makes the version buttons work in the browser (≈1 KB, no dependencies).

    import { enhance } from 'bayaz/client';
    enhance();               // the whole page; returns a function that undoes it

  A container with data-view holds elements with data-v (one per version) and buttons with data-v.
  Clicking a button shows that version and hides the others. A "bayaz:view" event bubbles from the
  container with { view } in its detail.
*/

const owner = (el: Element) => el.closest('[data-view]');

/** Shows `view` in `container` (a :::quote figure or a rendered poem). */
export function show(container: HTMLElement, view: string) {
  container.dataset.view = view;
  container.querySelectorAll<HTMLElement>('[data-v]').forEach((el) => {
    if (owner(el) !== container) return;
    if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(el.dataset.v === view));
    else el.hidden = el.dataset.v !== view;
  });
  container.dispatchEvent(new CustomEvent('bayaz:view', { bubbles: true, detail: { view } }));
}

/** Listens for clicks on version buttons under `root`. Returns a function that stops listening. */
export function enhance(root: Document | HTMLElement = document): () => void {
  const onClick = (e: Event) => {
    const btn = (e.target as Element | null)?.closest?.('button[data-v]') as HTMLButtonElement | null;
    if (!btn) return;
    const box = owner(btn) as HTMLElement | null;
    if (box && btn.dataset.v) show(box, btn.dataset.v);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
