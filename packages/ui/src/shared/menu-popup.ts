import type { SlotFunction } from '@pdxui/core';
import type { MenuItem } from '../menu/menu-types';
import { onPressOutside } from './press-outside';
import '../menu/pdx-menu.pdx';

/** The pdx-menu this component opens: its props and its API, as the dropdown uses them. */
interface MenuHost extends HTMLElement {
  items: MenuItem[];
  open: boolean;
  minWidth: number;
  menuId: string;
  labelledBy: string;
  menuClass: string;
  renderItem: SlotFunction | null;
  closeSubmenu(): void;
}

interface PopupOptions {
  items: MenuItem[];
  minWidth?: number;
  renderItem?: SlotFunction | null;
  placement(): string;
  select(detail: { key: string; item: MenuItem }): void;
  check?(detail: { key: string; checked: boolean; radioGroup?: string; item: MenuItem }): void;
  closed(): void;
}

/** One opening of a menu button. The owner supplies the trigger and closes on teardown. */
export function openMenuPopup(triggerEl: HTMLElement, menuId: string, focus: 'first' | 'last', options: PopupOptions) {
  let menuEl: MenuHost | null = null;
  let scrollHandler: (() => void) | null = null;
  /** Removes the press-outside listener, added when the menu opens (#427). */
  let outsideDispose: (() => void) | null = null;
  let escHandler: ((e: KeyboardEvent) => void) | null = null;
  /** The element that had the focus when the menu opened: it gets it back on close. */
  let returnFocus: HTMLElement | null = null;

  function buildMenu(): MenuHost {
    const menu = document.createElement('pdx-menu') as MenuHost;
    // The PANEL is the element that is role="menu" — the id, the min-width
    // and `.pdx-dropdown-menu-panel` are on it; this host only places it.
    menu.dir = getComputedStyle(triggerEl).direction;
    menu.menuClass = 'pdx-dropdown-menu-panel';
    menu.menuId = menuId;
    menu.labelledBy = triggerEl.id;
    menu.minWidth = options.minWidth ?? 200;
    menu.renderItem = options.renderItem ?? null;
    menu.items = options.items;
    // Its events, as this element's: the menu lives on <body>, where a listener on the
    // dropdown would never hear them.
    menu.addEventListener('pdx-select', (e) => {
      e.stopPropagation();
      const d = (e as CustomEvent<{ key: string; item: MenuItem }>).detail;
      options.select(d);
    });
    menu.addEventListener('pdx-check', (e) => {
      e.stopPropagation();
      const d = (e as CustomEvent<{ key: string; checked: boolean; radioGroup?: string; item: MenuItem }>).detail;
      options.check?.(d);
    });
    // A chosen entry, and Escape inside it: the menu closes itself and says so with
    // `open-change` `{ value: false }` (#288); the dropdown takes it away.
    menu.addEventListener('open-change', (e) => {
      if (!(e as CustomEvent<{ value: boolean }>).detail.value) close();
    });
    return menu;
  }

  // Where the focus goes back on close: what had it now — an invoker that is not the trigger
  // (`command="--show"`), or the trigger itself — and the trigger when nothing had it.
  const before = document.activeElement;
  returnFocus = before instanceof HTMLElement && before !== document.body ? before : null;
  menuEl = buildMenu();
  triggerEl.setAttribute('aria-expanded', 'true');
  // Only while open: the menu leaves the document when it closes.
  triggerEl.setAttribute('aria-controls', menuId);

  menuEl.open = true;
  // Hidden until it is placed with its real size, two frames on: placed now, it has none,
  // and an `end` placement would put it off the screen for those frames.
  menuEl.style.visibility = 'hidden';
  document.body.appendChild(menuEl);
  positionMenu();

  scrollHandler = () => positionMenu();
  window.addEventListener('scroll', scrollHandler, { capture: true, passive: true });
  window.addEventListener('resize', scrollHandler, { passive: true });

  // pdx-menu puts the focus on its first item when it opens; the last is ours to ask for.
  // Two frames: the menu builds in one and focuses in the next.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    // Placed again now that the list is drawn: measured at append, it had no size yet.
    positionMenu();
    if (!menuEl) return;
    menuEl.style.visibility = '';
    const enabled = menuEl?.querySelectorAll<HTMLElement>(':scope > [role="menu"] > .pdx-menu-item:not([disabled])');
    // A reader who already moved to another entry keeps their place: pulled back, the
    // ArrowRight they pressed on a submenu's entry would land on another one. The
    // first entry is where pdx-menu's own opening puts the focus, so it is not a move; a
    // submenu is drawn on <body>, so being in one is.
    const active = document.activeElement;
    const moved = !!active && active !== enabled?.[0]
      && (!!menuEl?.contains(active) || !!active.closest?.('[data-submenu-key]'));
    if (moved) return;
    const target = enabled?.[focus === 'last' ? enabled.length - 1 : 0];
    target?.focus();
  }));

  // Click-outside
  outsideDispose = onPressOutside({
    inside: (t) => !!(triggerEl?.contains(t) || menuEl?.contains(t) || (t as Element).closest?.('[data-submenu-key]')),
    outside: () => close(),
  });

  // Escape closes. Tab closes too (APG menu button) and is NOT prevented: close() puts focus
  // back on the trigger first, so the browser's Tab moves on from the menu button. Escape
  // inside an open SUBMENU is the submenu's: it closes that one and stays in the menu.
  escHandler = (e: KeyboardEvent) => {
    const inSubmenu = (e.target as Element | null)?.closest?.('[data-submenu-key]');
    if (e.key === 'Escape' && !inSubmenu) { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') close();
  };
  document.addEventListener('keydown', escHandler, true);
  return {
    close,
    update(items: MenuItem[], width: number) {
      if (menuEl) {
        menuEl.minWidth = width;
        menuEl.items = items;
      }
    },
  };

  // Closes the menu.
  function close(): void {
    if (!menuEl) return;

    triggerEl.setAttribute('aria-expanded', 'false');
    triggerEl.removeAttribute('aria-controls');
    menuEl.closeSubmenu?.(); menuEl.remove(); menuEl = null;
    outsideDispose?.(); outsideDispose = null;
    if (escHandler) { document.removeEventListener('keydown', escHandler, true); escHandler = null; }
    if (scrollHandler) { window.removeEventListener('scroll', scrollHandler, true); window.removeEventListener('resize', scrollHandler); scrollHandler = null; }
    (returnFocus?.isConnected ? returnFocus : triggerEl)?.focus();
    returnFocus = null;
    options.closed();
  }

  function positionMenu(): void {
    if (!triggerEl || !menuEl) return;
    const tRect = triggerEl.getBoundingClientRect();
    const where = options.placement();
    menuEl.style.position = 'fixed';
    menuEl.style.zIndex = '1000';

    // Measured hidden, and left as it was: still hidden while the opening places it.
    const shown = menuEl.style.visibility;
    menuEl.style.visibility = 'hidden';
    const mRect = menuEl.getBoundingClientRect();
    menuEl.style.visibility = shown;

    let top = 0, left = 0;
    if (where.startsWith('bottom')) {
      top = tRect.bottom + 4;
      left = where.includes('end') !== (menuEl.dir === 'rtl') ? tRect.right - mRect.width : tRect.left;
    } else if (where.startsWith('top')) {
      top = tRect.top - mRect.height - 4;
      left = where.includes('end') !== (menuEl.dir === 'rtl') ? tRect.right - mRect.width : tRect.left;
    }
    if (top + mRect.height > window.innerHeight - 8 && where.startsWith('bottom')) top = tRect.top - mRect.height - 4;
    if (top < 8 && where.startsWith('top')) top = tRect.bottom + 4;
    if (left + mRect.width > window.innerWidth - 8) left = window.innerWidth - mRect.width - 8;
    if (left < 8) left = 8;
    if (top < 8) top = 8;

    menuEl.style.top = top + 'px';
    menuEl.style.left = left + 'px';
  }
}
