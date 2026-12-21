// ── Toolbar panels ────────────────────────────────────────────────
// What the toolbar's table and colour buttons open (#1696): an 8×8 grid that sizes a new table, the
// menu of row and column operations when the caret is in one, and a colour panel of the theme's
// swatches with pdx-color-picker for any other colour.
//
// A panel is a non-modal `role="dialog"` named after the button: focus goes in when it opens, Escape
// gives it back to the button, a press outside closes it. One panel is open at a time, and opening
// one closes the grid menu the other buttons use.

import type { EditorView } from '../view/view.js';
import type { EditorTransaction } from '../state/state.js';
import type { CommandFn } from '../state/plugin.js';
import { uiString, uiAttr, uiText, format } from '../../shared/i18n';
import '../rich-text-strings';
import { onPressOutside } from '../../shared/press-outside';
import { openGridMenu, closeGridMenu } from '../../data-grid/grid-menu';
import { insertTable, MAX_TABLE_SIZE, inTable, setCellBackground } from '../table/table-commands.js';
import { setTextColor, setHighlight } from '../extensions/marks.js';

let openPanelState: { anchor: HTMLElement; close(returnFocus: boolean): void } | null = null;

/** Close the open panel, if any, leaving the focus where it is. */
export function closeToolbarPanel(): void {
  openPanelState?.close(false);
}

/** Run a command built for a value (a colour, a size) against the editor. */
function run(view: EditorView, command: CommandFn): void {
  command(view.state, (tr) => view.dispatch(tr as EditorTransaction));
}

/** Under the button, kept inside the viewport. */
function placeUnder(panel: HTMLElement, rect: DOMRect): void {
  const MARGIN = 8;
  panel.style.top = `${rect.bottom + 4}px`;
  panel.style.left = `${Math.max(MARGIN, Math.min(rect.left, window.innerWidth - panel.offsetWidth - MARGIN))}px`;
}

/**
 * Open a panel from `anchor`, or close it if it is already open from there. `build` fills it and
 * returns the control the focus goes to.
 */
function openPanel(
  anchor: HTMLElement,
  label: () => string,
  build: (panel: HTMLElement, close: (returnFocus: boolean) => void) => HTMLElement | null,
): void {
  const wasOpenHere = openPanelState?.anchor === anchor;
  closeToolbarPanel();
  closeGridMenu();
  if (wasOpenHere) return;

  const panel = document.createElement('div');
  panel.className = 'pdx-rt-panel';
  panel.setAttribute('role', 'dialog');
  uiAttr(panel, 'aria-label', label);
  panel.style.position = 'fixed';
  panel.style.zIndex = '1000';

  const offPress = onPressOutside({
    type: 'pointerdown',
    capture: true,
    // The button's own click toggles the panel: leave that to it.
    inside: (t) => panel.contains(t) || anchor.contains(t),
    outside: () => close(false),
  });

  function close(returnFocus: boolean): void {
    if (openPanelState?.anchor !== anchor) return;
    openPanelState = null;
    offPress();
    panel.remove();
    anchor.setAttribute('aria-expanded', 'false');
    if (returnFocus && anchor.isConnected) anchor.focus();
  }

  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    // A control inside that handles its own Escape stops it; one that reaches here closes the panel,
    // and goes no further — not to a dialog the editor sits in.
    e.preventDefault();
    e.stopPropagation();
    close(true);
  });

  openPanelState = { anchor, close };
  const first = build(panel, close);
  document.body.appendChild(panel);
  placeUnder(panel, anchor.getBoundingClientRect());
  anchor.setAttribute('aria-expanded', 'true');
  first?.focus();
}

// ── Table ────────────────────────────────────────────────────

/**
 * The grid that sizes a new table: MAX_TABLE_SIZE × MAX_TABLE_SIZE cells, each a button named by the
 * size it inserts. The arrows move between them, and the cells up to the focused or hovered one are lit.
 */
export function openTableSizePanel(anchor: HTMLElement, view: EditorView): void {
  openPanel(anchor, () => uiString('rich-text', 'insertTable'), (panel, close) => {
    const grid = document.createElement('div');
    grid.className = 'pdx-rt-size-grid';
    const caption = document.createElement('div');
    caption.className = 'pdx-rt-size-label';
    // Each cell's name already says it: the caption is for the eye.
    caption.setAttribute('aria-hidden', 'true');

    const size = (rows: number, cols: number): string => format(uiString('rich-text', 'tableSize'), { rows, cols });
    const cells: HTMLButtonElement[] = [];
    const show = (rows: number, cols: number): void => {
      for (const cell of cells) {
        cell.classList.toggle('pdx-rt-size-on', Number(cell.dataset.rows) <= rows && Number(cell.dataset.cols) <= cols);
      }
      caption.textContent = size(rows, cols);
    };

    for (let rows = 1; rows <= MAX_TABLE_SIZE; rows++) {
      for (let cols = 1; cols <= MAX_TABLE_SIZE; cols++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'pdx-rt-size-cell';
        cell.tabIndex = -1;
        cell.dataset.rows = String(rows);
        cell.dataset.cols = String(cols);
        uiAttr(cell, 'aria-label', () => size(rows, cols));
        cell.addEventListener('mouseenter', () => show(rows, cols));
        cell.addEventListener('focus', () => show(rows, cols));
        cell.addEventListener('click', () => {
          close(false);
          run(view, insertTable(rows, cols));
          view.focus();
        });
        cells.push(cell);
        grid.appendChild(cell);
      }
    }

    grid.addEventListener('keydown', (e) => {
      const at = cells.indexOf(document.activeElement as HTMLButtonElement);
      if (at < 0) return;
      const row = Math.floor(at / MAX_TABLE_SIZE);
      const col = at % MAX_TABLE_SIZE;
      let next: number;
      switch (e.key) {
        case 'ArrowRight': next = row * MAX_TABLE_SIZE + Math.min(col + 1, MAX_TABLE_SIZE - 1); break;
        case 'ArrowLeft': next = row * MAX_TABLE_SIZE + Math.max(col - 1, 0); break;
        case 'ArrowDown': next = Math.min(row + 1, MAX_TABLE_SIZE - 1) * MAX_TABLE_SIZE + col; break;
        case 'ArrowUp': next = Math.max(row - 1, 0) * MAX_TABLE_SIZE + col; break;
        case 'Home': next = row * MAX_TABLE_SIZE; break;
        case 'End': next = row * MAX_TABLE_SIZE + MAX_TABLE_SIZE - 1; break;
        case 'Enter': case ' ':
          // Handled here, not left to the button's activation: the panel closes on it either way.
          e.preventDefault();
          cells[at].click();
          return;
        default: return;
      }
      e.preventDefault();
      cells[at].tabIndex = -1;
      cells[next].tabIndex = 0;
      cells[next].focus();
    });

    panel.append(grid, caption);
    cells[0].tabIndex = 0;
    show(1, 1);
    return cells[0];
  });
}

/** The operations the table menu offers, in its order; the last is the destructive one. */
const TABLE_ACTIONS = [
  'addRowBefore', 'addRowAfter', 'addColumnBefore', 'addColumnAfter', 'deleteRow', 'deleteColumn',
  'mergeCells', 'splitCell', 'toggleHeaderRow', 'toggleHeaderColumn', 'deleteTable',
] as const;

/** The row and column operations, for a caret in a table. One that cannot run is aria-disabled. */
export function openTableMenu(anchor: HTMLElement, view: EditorView): void {
  closeToolbarPanel();
  openGridMenu(anchor, TABLE_ACTIONS.map((command) => ({
    label: uiString('rich-text', command),
    danger: command === 'deleteTable',
    disabled: !view.canExecCommand(command),
    select: () => {
      view.execCommand(command);
      view.focus();
    },
  })), {
    label: uiString('rich-text', 'table'),
    menuClass: 'pdx-menu pdx-rt-menu',
    itemClass: 'pdx-menu-item',
    place: (menu, rect) => {
      menu.style.top = `${rect.bottom + 4}px`;
      menu.style.left = `${rect.left}px`;
    },
  });
}

// ── Colours ──────────────────────────────────────────────────

/** A swatch: the theme role it is named by, and the token it takes its colour from. */
type Swatch = readonly [label: string, token: string];

// Text takes a role's ink, the colour made to be read on the page; a highlight its soft tint, the one
// made to sit behind text (a fill colour is never a text colour).
const TEXT_SWATCHES: readonly Swatch[] = [
  ['colorMuted', '--pdx-color-muted'], ['colorPrimary', '--pdx-color-primary-ink'],
  ['colorAccent', '--pdx-color-accent-ink'], ['colorDanger', '--pdx-color-danger-ink'],
  ['colorWarning', '--pdx-color-warning-ink'], ['colorSuccess', '--pdx-color-success-ink'],
  ['colorInfo', '--pdx-color-info-ink'],
];
const HIGHLIGHT_SWATCHES: readonly Swatch[] = [
  ['colorPrimary', '--pdx-color-primary-soft'], ['colorAccent', '--pdx-color-accent-soft'],
  ['colorDanger', '--pdx-color-danger-soft'], ['colorWarning', '--pdx-color-warning-soft'],
  ['colorSuccess', '--pdx-color-success-soft'], ['colorInfo', '--pdx-color-info-soft'],
];

/**
 * The colour a token computes to where the editor is: the value, not `var(--…)`. The document keeps
 * it, so the HTML it gives back shows the same colour on a page without the theme.
 */
function resolveColor(where: HTMLElement, token: string): string | null {
  const probe = document.createElement('span');
  probe.style.color = `var(${token})`;
  where.appendChild(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value && !value.includes('var(') ? value : null;
}

/** A row of swatch buttons, each running `pick` with its colour: the swatches whose token the theme resolves. */
function swatchRow(where: HTMLElement, list: readonly Swatch[], pick: (color: string) => void): HTMLElement {
  const swatches = document.createElement('div');
  swatches.className = 'pdx-rt-swatches';
  for (const [name, token] of list) {
    const color = resolveColor(where, token);
    if (!color) continue;
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'pdx-rt-swatch';
    swatch.dataset.color = color;
    // The swatch's own colour is what it shows: data, not styling the design system could hold.
    swatch.style.setProperty('--pdx-rt-swatch', color);
    uiAttr(swatch, 'aria-label', () => uiString('rich-text', name));
    uiAttr(swatch, 'title', () => uiString('rich-text', name));
    swatch.addEventListener('click', () => pick(color));
    swatches.appendChild(swatch);
  }
  return swatches;
}

let cellBackgroundIds = 0;

/** The cells' background in the highlight panel: a named group of the same tints, and Remove color. */
function cellBackgroundGroup(view: EditorView, where: HTMLElement, close: (returnFocus: boolean) => void): HTMLElement {
  const group = document.createElement('div');
  group.className = 'pdx-rt-cell-background';
  group.setAttribute('role', 'group');
  const title = document.createElement('div');
  title.className = 'pdx-rt-panel-label';
  title.id = `pdx-rt-cell-bg-${++cellBackgroundIds}`;
  uiText(title, () => uiString('rich-text', 'cellBackground'));
  group.setAttribute('aria-labelledby', title.id);
  const pick = (color: string | null): void => {
    close(false);
    run(view, setCellBackground(color));
    view.focus();
  };
  const none = document.createElement('button');
  none.type = 'button';
  none.className = 'pdx-rt-color-remove';
  uiText(none, () => uiString('rich-text', 'removeColor'));
  none.addEventListener('click', () => pick(null));
  group.append(title, swatchRow(where, HIGHLIGHT_SWATCHES, pick), none);
  return group;
}

/**
 * The text or highlight colour panel: the theme's swatches, Remove colour, and a custom colour. In a
 * table the highlight panel also colours the cells (#1862): the selected ones, or the caret's.
 */
export function openColorPanel(anchor: HTMLElement, view: EditorView, kind: 'text' | 'highlight'): void {
  const label = kind === 'text' ? 'textColor' : 'highlightColor';
  openPanel(anchor, () => uiString('rich-text', label), (panel, close) => {
    const apply = (color: string): CommandFn => (kind === 'text' ? setTextColor(color) : setHighlight(color));
    const where = anchor.parentElement ?? document.body;
    const swatches = swatchRow(where, kind === 'text' ? TEXT_SWATCHES : HIGHLIGHT_SWATCHES, (color) => {
      close(false);
      run(view, apply(color));
      view.focus();
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'pdx-rt-color-remove';
    uiText(remove, () => uiString('rich-text', 'removeColor'));
    remove.addEventListener('click', () => {
      close(false);
      view.execCommand(kind === 'text' ? 'unsetTextColor' : 'unsetHighlight');
      view.focus();
    });

    // Any other colour. Loaded the first time a panel opens, not with the editor. It stays open while
    // the colour is chosen: each change colours the selection, which the panel never moves.
    void import('../../color-picker/pdx-color-picker.pdx');
    const picker = document.createElement('pdx-color-picker');
    picker.setAttribute('inline', '');
    uiAttr(picker, 'label', () => uiString('rich-text', 'customColor'));
    picker.addEventListener('value-change', (e) => {
      const color = (e as CustomEvent<{ value?: string }>).detail?.value;
      if (color) run(view, apply(color));
    });

    panel.append(swatches, remove);
    if (kind === 'highlight' && inTable(view.state)) panel.appendChild(cellBackgroundGroup(view, where, close));
    panel.appendChild(picker);
    return swatches.querySelector<HTMLElement>('.pdx-rt-swatch') ?? remove;
  });
}
