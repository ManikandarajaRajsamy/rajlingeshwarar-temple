/**
 * Every <select> in the app opens the app's own list instead of the browser's or the phone's picker.
 * The <select> itself stays in the page (forms, labels and keyboard focus keep working); choosing
 * from the list sets its value and fires the usual `input` and `change` events.
 */
export function installDropdowns(): void {
  let owner: HTMLSelectElement | null = null;
  let panel: HTMLDivElement | null = null;
  let touch: { x: number; y: number } | null = null;

  const selectOf = (e: Event): HTMLSelectElement | null => {
    const s = (e.target as Element | null)?.closest?.('select') ?? null;
    return s && !s.disabled && !s.multiple ? s : null;
  };

  const close = (refocus = false): void => {
    const select = owner;
    panel?.remove();
    select?.setAttribute('aria-expanded', 'false');
    owner = panel = null;
    if (refocus) select?.focus({ preventScroll: true });
  };

  const pick = (index: number): void => {
    const select = owner!;
    const changed = select.selectedIndex !== index;
    close(true);
    if (!changed) return;
    select.selectedIndex = index;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  /** Under the field, or above it when there is more room there. */
  const place = (select: HTMLSelectElement, list: HTMLDivElement): void => {
    const r = select.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const width = Math.min(Math.max(r.width, 180), vw - 16);
    const below = vh - r.bottom - 12, above = r.top - 12;
    const up = below < Math.min(list.scrollHeight, 220) && above > below;
    Object.assign(list.style, {
      width: `${width}px`,
      left: `${Math.max(8, Math.min(r.left, vw - width - 8))}px`,
      maxHeight: `${Math.min(300, up ? above : below)}px`,
      top: up ? '' : `${r.bottom + 4}px`,
      bottom: up ? `${vh - r.top + 4}px` : '',
    });
  };

  const open = (select: HTMLSelectElement): void => {
    if (owner === select) { close(true); return; }
    close();
    const list = document.createElement('div');
    list.className = 'dd-list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', select.getAttribute('aria-label') ?? select.labels?.[0]?.firstChild?.textContent?.trim() ?? 'Choose');
    Array.from(select.options).forEach((o, i) => {
      if (o.hidden) return;
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(i === select.selectedIndex));
      item.disabled = o.disabled;
      item.textContent = o.text;
      item.addEventListener('click', () => pick(i));
      list.appendChild(item);
    });
    // inside an open dialog the list belongs to the dialog, so focus stays there
    (select.closest('[role=dialog]') ?? document.body).appendChild(list);
    owner = select;
    panel = list;
    select.setAttribute('aria-expanded', 'true');
    place(select, list);
    const chosen = list.querySelector<HTMLButtonElement>('[aria-selected=true]') ?? list.querySelector('button');
    chosen?.focus({ preventScroll: true });
    if (chosen) list.scrollTop = chosen.offsetTop - list.clientHeight / 2 + chosen.offsetHeight / 2;
  };

  const capture = { capture: true } as const;

  // touch: act on a tap, not on a finger that is scrolling the page
  document.addEventListener('touchstart', e => { touch = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { capture: true, passive: true });
  document.addEventListener('touchend', e => {
    const select = selectOf(e), t = e.changedTouches[0];
    if (!select || !touch || Math.hypot(t.clientX - touch.x, t.clientY - touch.y) > 10) return;
    e.preventDefault(); // stops the phone's own picker, and the mouse events that would follow
    open(select);
  }, { capture: true, passive: false });

  document.addEventListener('mousedown', e => {
    const select = selectOf(e);
    if (select) {
      e.preventDefault();
      if (e.button === 0) open(select);
    } else if (panel && !panel.contains(e.target as Node)) close();
  }, capture);
  document.addEventListener('click', e => { if (selectOf(e)) e.preventDefault(); }, capture);

  document.addEventListener('keydown', e => {
    if (panel && panel.contains(e.target as Node)) {
      const items = Array.from(panel.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      const to = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : null;
      if (to !== null) { e.preventDefault(); items[(to + items.length) % items.length]?.focus(); }
      else if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation(); // Escape closes the list only, not a dialog around it
        close(true);
      }
      return;
    }
    const select = selectOf(e);
    if (select && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(select); }
  }, capture);

  // the list does not follow its field, so it closes when the page moves under it
  document.addEventListener('scroll', e => { if (panel && e.target !== panel) close(); }, { capture: true, passive: true });
  window.addEventListener('resize', () => close());
  window.addEventListener('hashchange', () => close());
}
