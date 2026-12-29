// ── Toolbar Engine ────────────────────────────────────────────────
// Configurable toolbar that reads editor state and dispatches commands.
// Supports string-based config DSL: "bold italic | heading | list | link"

import { editorDirection, type EditorView } from '../view/view.js';
import type { Extension } from '../state/plugin.js';
import type { EditorState, EditorTransaction } from '../state/state.js';
import { insertInlineAtom, variableNode } from '../extensions/inline-atoms.js';
import type { MentionItem } from '../../mention/mention-types';
import { uiString, uiAttr} from '../../shared/i18n';
import '../rich-text-strings';
import { openGridMenu, type GridMenuItem } from '../../data-grid/grid-menu';
import { defineToolbarIcons, itemName, TOOLBAR_ITEMS, TOOLBAR_PRESETS, type ToolbarItem } from './toolbar-items.js';
import { openCodeLanguageMenu, updateCodeBlockButton } from './toolbar-code-block.js';
import { listStyleMenuItems, updateListStyleButton } from './toolbar-list-style.js';

export { TOOLBAR_PRESETS, type ToolbarItem } from './toolbar-items.js';

// ── Parse toolbar config DSL ──────────────────────────────────

export function parseToolbarConfig(config: string | boolean, extensions: readonly Extension[] = []): ToolbarItem[][] {
  if (config === false) return [];
  if (config === true) config = TOOLBAR_PRESETS.standard;

  const preset = Object.hasOwn(TOOLBAR_PRESETS, config) && TOOLBAR_PRESETS[config];
  if (preset) config = preset;

  const groups: ToolbarItem[][] = [];
  const sections = (config as string).split('|').map(s => s.trim());

  for (const section of sections) {
    const items: ToolbarItem[] = [];
    const names = section.split(/\s+/);
    for (const name of names) {
      if (Object.hasOwn(TOOLBAR_ITEMS, name)) {
        items.push(TOOLBAR_ITEMS[name]!);
        continue;
      }
      // Last contribution wins, just like commands in createEditorState.
      for (let i = extensions.length - 1; i >= 0; i--) {
        const buttons = extensions[i]!.buttons;
        if (buttons && Object.hasOwn(buttons, name)) {
          items.push({ ...buttons[name]!, name, command: name });
          break;
        }
      }
    }
    if (items.length > 0) groups.push(items);
  }

  return groups;
}

// ── Render toolbar DOM ────────────────────────────────────────

/** What the editor gives its toolbar beyond the commands. */
export interface ToolbarOptions {
  /** The mail-merge variables the `variable` menu offers, read when it opens (#1699). */
  readonly variables?: () => readonly MentionItem[];
  /**
   * Keep the toolbar to one row (#1869): the groups that do not fit go, in order, into a More menu
   * button at its end. The editor's top toolbar; not the bubble, which is as wide as its buttons.
   */
  readonly overflow?: boolean;
}

/**
 * Draw the toolbar into `container`. Returns what stops it: the overflow's observer, when it has one.
 * A second render into the same container stops the first's on its own.
 */
export function renderToolbar(
  groups: ToolbarItem[][],
  view: EditorView,
  container: HTMLElement,
  options: ToolbarOptions = {},
): () => void {
  toolbarOverflow.get(container)?.();
  toolbarOverflow.delete(container);
  defineToolbarIcons();
  container.innerHTML = '';
  container.classList.add('pdx-rt-toolbar');
  container.setAttribute('role', 'toolbar');
  uiAttr(container, 'aria-label', () => uiString('rich-text', 'toolbar'));

  for (let gi = 0; gi < groups.length; gi++) {
    if (gi > 0) {
      const sep = document.createElement('div');
      sep.classList.add('pdx-rt-toolbar-sep');
      container.appendChild(sep);
    }

    const group = document.createElement('div');
    group.classList.add('pdx-rt-toolbar-group');

    for (const item of groups[gi]) {
      const btn = createToolbarButton(item, view, options);
      group.appendChild(btn);
    }

    container.appendChild(group);
  }

  const stopOverflow = options.overflow ? overflowIntoMenu(container) : null;

  // One tab stop, arrow keys inside it (WAI-ARIA toolbar), so the keyboard reaches the toolbar.
  // Not core's focusGroup: it
  // focuses the item on pointerdown, and a click must leave the focus in the editor.
  const all = container.querySelectorAll<HTMLButtonElement>('.pdx-rt-toolbar-btn');
  all.forEach((b, i) => { b.tabIndex = i === 0 ? 0 : -1; });
  const previous = toolbarKeydown.get(container);
  if (previous) container.removeEventListener('keydown', previous);
  const onKeydown = (e: KeyboardEvent): void => moveToolbarFocus(container, e);
  toolbarKeydown.set(container, onKeydown);
  container.addEventListener('keydown', onKeydown);
  // The same function each time: a second render adds no second listener.
  for (const type of ['mousedown', 'click', 'keydown']) container.addEventListener(type, stopUnavailable, true);
  // The state at the caret now, before the first edit: indent outside a list is already unavailable.
  updateToolbarState(container, view.state, view.sourceOpen);

  if (!stopOverflow) return () => {};
  toolbarOverflow.set(container, stopOverflow);
  return () => {
    stopOverflow();
    if (toolbarOverflow.get(container) === stopOverflow) toolbarOverflow.delete(container);
  };
}

/** The keydown listener each toolbar container holds, so a re-render replaces it instead of adding one. */
const toolbarKeydown = new WeakMap<HTMLElement, (e: KeyboardEvent) => void>();

/** The overflow each toolbar container runs, stopped by the next render into it. */
const toolbarOverflow = new WeakMap<HTMLElement, () => void>();

/**
 * What a button does when it is chosen from the More menu instead of pressed (#1869): its own action,
 * with `anchor` (the More button) in its place for what opens next to it — the heading menu, the table
 * grid, the colour swatches. Set by each button's maker.
 */
const activators = new WeakMap<HTMLElement, (anchor: HTMLElement) => void>();

/** A button the toolbar shows: not hidden, and not inside a hidden group. */
const shownButton = (b: HTMLElement): boolean => b.closest('[hidden]') === null;

/**
 * The toolbar on one row (#1869). The More button goes at its end; when the groups are wider than
 * the toolbar, the last ones are hidden, with the separator before each, until the row fits, and the
 * More menu offers their items in order. A `ResizeObserver` does it again when the toolbar's width
 * changes, so a group comes back when there is room. Returns what stops the observer.
 */
function overflowIntoMenu(container: HTMLElement): () => void {
  const groups = Array.from(container.querySelectorAll<HTMLElement>(':scope > .pdx-rt-toolbar-group'));
  const more = document.createElement('button');
  more.type = 'button';
  more.classList.add('pdx-rt-toolbar-btn', 'pdx-rt-toolbar-more');
  more.dataset.menu = 'more';
  const name = () => uiString('rich-text', 'more');
  uiAttr(more, 'title', name);
  uiAttr(more, 'aria-label', name);
  more.setAttribute('aria-haspopup', 'menu');
  more.setAttribute('aria-expanded', 'false');
  more.tabIndex = -1;
  more.hidden = true;
  const icon = document.createElement('pdx-icon');
  icon.setAttribute('name', 'more-horizontal');
  icon.setAttribute('size', '16');
  more.appendChild(icon);
  container.appendChild(more);

  const overflows = (): boolean => container.scrollWidth > container.clientWidth;
  const fit = (): void => {
    for (const child of Array.from(container.children)) (child as HTMLElement).hidden = false;
    more.hidden = true;
    if (overflows()) {
      more.hidden = false;
      for (let i = groups.length - 1; i >= 0 && overflows(); i--) {
        groups[i].hidden = true;
        const sep = groups[i].previousElementSibling as HTMLElement | null;
        if (sep?.classList.contains('pdx-rt-toolbar-sep')) sep.hidden = true;
      }
    }
    keepTabStop(container);
  };

  const open = (): void => {
    const items: GridMenuItem[] = [];
    for (const group of groups) {
      if (!group.hidden) continue;
      for (const btn of Array.from(group.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn'))) {
        items.push({
          label: btn.getAttribute('aria-label') ?? '',
          icon: btn.querySelector('pdx-icon')?.getAttribute('name') ?? undefined,
          // What updateToolbarState said of the button: undo with nothing to undo is unavailable here too.
          disabled: btn.getAttribute('aria-disabled') === 'true',
          select: () => activators.get(btn)?.(more),
        });
      }
    }
    openGridMenu(more, items, {
      label: name(),
      menuClass: 'pdx-menu pdx-rt-menu',
      itemClass: 'pdx-menu-item',
      place: placeUnder,
    });
  };
  more.addEventListener('mousedown', (e) => e.preventDefault());
  more.addEventListener('click', open);
  more.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (more.getAttribute('aria-expanded') !== 'true') open();
  });

  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(container);
  return () => observer.disconnect();
}

/** The one tab stop on a button the toolbar shows: the first one, if the stop's own button was hidden. */
function keepTabStop(container: HTMLElement): void {
  const all = Array.from(container.querySelectorAll<HTMLButtonElement>('.pdx-rt-toolbar-btn'));
  const stop = all.find(b => b.tabIndex === 0);
  if (stop && shownButton(stop)) return;
  const first = all.find(shownButton);
  for (const b of all) b.tabIndex = b === first ? 0 : -1;
}

/** A toolbar menu under its button, from its start. */
function placeUnder(menu: HTMLElement, rect: DOMRect): void {
  menu.style.top = `${rect.bottom + 4}px`;
  menu.style.left = `${rect.left}px`;
}

/** Left/Right/Home/End between the enabled buttons the toolbar shows, wrapping; the focused one becomes the tab stop. */
function moveToolbarFocus(container: HTMLElement, e: KeyboardEvent): void {
  const all = Array.from(container.querySelectorAll<HTMLButtonElement>('.pdx-rt-toolbar-btn'));
  const enabled = all.filter(b => !b.disabled && shownButton(b));
  const at = enabled.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0 || enabled.length === 0) return;
  let next: number;
  switch (e.key) {
    case 'ArrowRight': next = (at + 1) % enabled.length; break;
    case 'ArrowLeft': next = (at - 1 + enabled.length) % enabled.length; break;
    case 'Home': next = 0; break;
    case 'End': next = enabled.length - 1; break;
    default: return;
  }
  e.preventDefault();
  for (const b of all) b.tabIndex = -1;
  enabled[next].tabIndex = 0;
  enabled[next].focus();
}

// Retain the actual button descriptor per editor, including local extensions. Avoid
// rebuilding and searching the whole built-in catalogue per button on each keystroke.
const buttonItems = new WeakMap<Element, ToolbarItem>();

function createToolbarButton(item: ToolbarItem, view: EditorView, options: ToolbarOptions): HTMLElement {
  if (item.type === 'dropdown' && (item.children?.length || item.listStyles)) return createMenuButton(item, item.children ?? [], view);
  if (item.panel === 'variable') return createVariableButton(item, view, options.variables ?? (() => []));
  if (item.panel && item.panel !== 'codeLanguage') return createPanelButton(item, item.panel, view);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.classList.add('pdx-rt-toolbar-btn');
  const name = () => itemName(item, view.state.keymap);
  uiAttr(btn, 'title', name);
  btn.dataset.command = item.command;
  buttonItems.set(btn, item);
  // The code-block button (#1855): updateToolbarState finds it by its panel.
  if (item.panel) btn.dataset.panel = item.panel;
  uiAttr(btn, 'aria-label', name);
  btn.tabIndex = -1;
  // Fullscreen (#1868): off until the element turns it on, and says so from the start.
  if (item.host === 'toggle') btn.setAttribute('aria-pressed', 'false');

  // Icon — use pdx-icon custom element
  const icon = document.createElement('pdx-icon');
  icon.setAttribute('name', item.icon);
  icon.setAttribute('size', '16');
  btn.appendChild(icon);

  // A command that cannot run is aria-disabled, not disabled: the button keeps its place on the arrow
  // keys' path, and a press on it runs nothing.
  const unavailable = (): boolean => btn.getAttribute('aria-disabled') === 'true';
  // The code-block button in a code block opens the menu of its language instead (#1855): it says so
  // with aria-haspopup, which updateToolbarState sets from where the caret is. It opens on the click,
  // as the menu buttons do; ArrowDown opens it too.
  const menu = (): boolean => btn.getAttribute('aria-haspopup') === 'menu';
  const openMenu = (anchor: HTMLElement): void => openCodeLanguageMenu(view, anchor, placeUnder);

  // Whether the last press ran the command: its click then does nothing more, even when the command
  // has just made the code block whose menu the button now offers.
  let ran = false;

  // Click handler
  btn.addEventListener('mousedown', (e) => {
    e.preventDefault(); // don't steal focus from editor
    ran = !unavailable() && !menu();
    if (ran) view.execCommand(item.command);
  });
  // Enter and Space on a focused button fire a click with detail 0 and no mousedown before it. A
  // mouse click (detail ≥ 1) already ran the command on mousedown.
  btn.addEventListener('click', (e) => {
    const pressed = e.detail > 0 && ran;
    ran = false;
    if (pressed || unavailable()) return;
    if (menu()) openMenu(btn);
    else if (e.detail === 0) view.execCommand(item.command);
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' || !menu()) return;
    e.preventDefault();
    if (btn.getAttribute('aria-expanded') !== 'true') openMenu(btn);
  });
  // From the More menu: the command, and the focus back in the text, as a menu choice does.
  activators.set(btn, (anchor) => {
    if (unavailable()) return;
    if (menu()) return openMenu(anchor);
    view.execCommand(item.command);
    view.focus();
  });

  return btn;
}

/**
 * A button that opens one of the toolbar's panels. The table button opens the size grid, or the row
 * and column menu when the caret is in a table; its aria-haspopup follows (updateToolbarState).
 */
function createPanelButton(item: ToolbarItem, panel: NonNullable<ToolbarItem['panel']>, view: EditorView): HTMLElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.classList.add('pdx-rt-toolbar-btn');
  const name = () => itemName(item, view.state.keymap);
  uiAttr(btn, 'title', name);
  uiAttr(btn, 'aria-label', name);
  btn.dataset.panel = panel;
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.tabIndex = -1;

  const icon = document.createElement('pdx-icon');
  icon.setAttribute('name', item.icon);
  icon.setAttribute('size', '16');
  btn.appendChild(icon);

  // The link, image, video and symbol buttons open a popover at the selection (#1697, #1872); the button says it is open
  // until the popover is gone.
  const expanded = (on: boolean): void => btn.setAttribute('aria-expanded', String(on));
  // The find panel (#1864) opens inside the editor's frame, not as a popup: the button says only
  // whether it is open.
  if (panel === 'find') {
    btn.removeAttribute('aria-haspopup');
    const openFind = (): Promise<void> => import('../view/find-panel.js')
      .then(({ openFindPanel }) => openFindPanel(view, 'find', () => expanded(false)))
      .then(() => expanded(true));
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', openFind);
    activators.set(btn, () => { void openFind(); });
    return btn;
  }
  if (panel === 'link' || panel === 'image' || panel === 'video' || panel === 'symbol') {
    const openPopover = (): Promise<void> => (panel === 'link'
      ? import('../view/link-popover.js').then(({ openLinkPopover }) => openLinkPopover(view, () => expanded(false)))
      : panel === 'image'
        // With a file provider, Upload and Browse beside the address (#1712); their module loads only then.
        ? Promise.all([
          import('../view/image-popover.js'),
          view.fileProvider ? import('../view/image-sources.js') : null,
        ]).then(([{ openImagePopover }, sources]) => openImagePopover(view, {
          sources: sources && view.fileProvider ? sources.imageSources(view.fileProvider) : [],
          onClose: () => expanded(false),
        }))
        // A video from the allow-list (#1872), and the symbol panel (#1866), at the selection the same way.
        : panel === 'video'
          ? import('../view/video-popover.js').then(({ openVideoPopover }) => openVideoPopover(view, () => expanded(false)))
          : import('../view/symbol-panel.js').then(({ openSymbolPanel }) => openSymbolPanel(view, () => expanded(false)))
    ).then(() => expanded(true));
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', openPopover);
    // At the selection either way: from the More menu as from the button.
    activators.set(btn, () => { void openPopover(); });
    return btn;
  }

  // The panels are loaded when one is first opened: an editor whose toolbar is never used to insert
  // a table or pick a colour does not carry them (#1696). Next to `anchor`: the button, or the More
  // button when the button is in its menu (#1869).
  const open = (anchor: HTMLElement): Promise<void> => import('./toolbar-panels.js').then(({ openTableSizePanel, openTableMenu, openColorPanel }) => {
    if (panel === 'table') {
      if (view.canExecCommand('deleteTable')) openTableMenu(anchor, view);
      else openTableSizePanel(anchor, view);
    } else {
      openColorPanel(anchor, view, panel === 'textColor' ? 'text' : 'highlight');
    }
  });

  // A mouse press leaves the focus in the editor, as on the other buttons; the click opens.
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => open(btn));
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (btn.getAttribute('aria-expanded') !== 'true') open(btn);
  });
  activators.set(btn, (anchor) => { void open(anchor); });

  return btn;
}

/**
 * A dropdown item as a WAI-ARIA menu button (#417): the trigger opens a `role="menu"` of its
 * children, each running its own command. It was a plain button running the item's own command,
 * so `heading` always made an H1 and `list` always a bullet list.
 *
 * The menu is the one the data grid's buttons open (`openGridMenu`): arrows, Home/End and
 * type-ahead between the items, Enter or Space to choose, Escape back to the trigger, a click
 * outside to close. A choice returns the focus to the editor, where the user goes on typing.
 */
function createMenuButton(item: ToolbarItem, children: ToolbarItem[], view: EditorView): HTMLElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.classList.add('pdx-rt-toolbar-btn');
  const name = () => itemName(item, view.state.keymap);
  uiAttr(btn, 'title', name);
  // No data-command: the trigger runs none, and updateToolbarState gives a command's button its
  // aria-pressed, which a menu button does not have.
  btn.dataset.menu = item.name;
  uiAttr(btn, 'aria-label', name);
  btn.setAttribute('aria-haspopup', 'menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.tabIndex = -1;

  // A name and an icon that name a side are the other side's in a right-to-left editor (#1698).
  const rtl = (): boolean => editorDirection(view) === 'rtl';
  const icon = document.createElement('pdx-icon');
  icon.setAttribute('name', (rtl() && item.iconRtl) || item.icon);
  icon.setAttribute('size', '16');
  btn.appendChild(icon);

  // From `anchor`: the button, or the More button when the button is in its menu (#1869).
  const open = (anchor: HTMLElement): void => {
    const items: GridMenuItem[] = children.map(child => ({
      label: uiString('rich-text', (rtl() && child.labelRtl) || child.label),
      icon: (rtl() && child.iconRtl) || child.icon,
      // One choice among them: the current one is checked, and the menu opens on it.
      checked: item.radio ? (child.isActive?.(view.state) ?? false) : undefined,
      select: () => {
        view.execCommand(child.command);
        view.focus();
      },
    }));
    // The style of the list at the caret (#1856), after the kinds.
    if (item.listStyles) items.push(...listStyleMenuItems(view));
    // The listStyle button outside a list: nothing to choose.
    if (items.length === 0 || btn.getAttribute('aria-disabled') === 'true') return;
    openGridMenu(anchor, items, {
    label: name(),
    radio: item.radio,
    menuClass: 'pdx-menu pdx-rt-menu',
    itemClass: 'pdx-menu-item',
    place: placeUnder,
    });
  };

  // A mouse press does not take the focus from the editor, as on the other buttons; the click opens.
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => open(btn));
  // ArrowDown opens the menu as well (WAI-ARIA menu button); Enter and Space click.
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (btn.getAttribute('aria-expanded') !== 'true') open(btn);
  });
  activators.set(btn, open);

  return btn;
}

/** Each `variable` button's own check of whether there is anything to insert. */
const variableButtons = new WeakMap<HTMLElement, () => unknown>();

/**
 * Bring the `variable` buttons in `container` up to the editor's variables, after they change: a list
 * that arrives once the toolbar is drawn turns the button on, an emptied one off (#1699).
 */
export function refreshVariableButtons(container: HTMLElement): void {
  container.querySelectorAll<HTMLElement>('[data-menu="variable"]').forEach(btn => variableButtons.get(btn)?.());
}

/**
 * The `variable` menu button (#1699): a menu of the editor's mail-merge variables, each inserting its
 * chip at the selection; a variable with a group is named `group › label`. Read when it opens, so the
 * list can change without a rebuild; with none, the button cannot run, and says so.
 */
function createVariableButton(item: ToolbarItem, view: EditorView, variables: () => readonly MentionItem[]): HTMLElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.classList.add('pdx-rt-toolbar-btn');
  const name = () => itemName(item, view.state.keymap);
  uiAttr(btn, 'title', name);
  uiAttr(btn, 'aria-label', name);
  btn.dataset.menu = item.name;
  btn.setAttribute('aria-haspopup', 'menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.tabIndex = -1;
  const icon = document.createElement('pdx-icon');
  icon.setAttribute('name', item.icon);
  icon.setAttribute('size', '16');
  btn.appendChild(icon);

  const refresh = (): readonly MentionItem[] => {
    const list = variables();
    if (list.length) btn.removeAttribute('aria-disabled');
    else btn.setAttribute('aria-disabled', 'true');
    btn.classList.toggle('pdx-rt-disabled', !list.length);
    return list;
  };
  refresh();
  variableButtons.set(btn, refresh);

  // From `anchor`: the button, or the More button when the button is in its menu (#1869).
  const open = (anchor: HTMLElement): void => {
    const list = refresh();
    if (!list.length) return;
    openGridMenu(anchor, list.map(v => ({
      label: v.description ? `${v.description} › ${v.label}` : v.label,
      select: () => {
        insertInlineAtom(variableNode(v.value))(view.state, (tr) => view.dispatch(tr as EditorTransaction));
        view.focus();
      },
    })), {
      label: name(),
      menuClass: 'pdx-menu pdx-rt-menu',
      itemClass: 'pdx-menu-item',
      place: placeUnder,
    });
  };
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => open(btn));
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (btn.getAttribute('aria-expanded') !== 'true') open(btn);
  });
  activators.set(btn, open);
  return btn;
}

/**
 * Update toolbar state. A button that toggles a mark reports it with aria-pressed; the others are not
 * toggles and carry none. A command that cannot run where the caret is — indent outside a list, undo
 * with nothing to undo — is aria-disabled: its dry run (no dispatch) says so (#1696).
 *
 * While the HTML source view is open (`sourceOpen`, #1867) the document is the text being typed
 * there: every item but `source` is aria-disabled, and `source` is pressed. The items it disabled are
 * given back when it closes, before the rest is worked out from the state again.
 */
export function updateToolbarState(container: HTMLElement, state: EditorState, sourceOpen = false): void {
  const buttons = container.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn');
  let held = heldBySource.get(container);
  if (sourceOpen) {
    if (!held) heldBySource.set(container, held = new Set());
    for (const btn of buttons) {
      if (btn.dataset.command === 'toggleSource') {
        btn.setAttribute('aria-pressed', 'true');
      } else if (btn.getAttribute('aria-disabled') !== 'true') {
        held.add(btn);
        setUnavailable(btn, true);
      }
    }
    return;
  }
  if (held) {
    for (const btn of held) setUnavailable(btn, false);
    heldBySource.delete(container);
  }
  for (const btn of buttons) {
    if (btn.dataset.command === 'toggleSource') btn.setAttribute('aria-pressed', 'false');
    if (btn.dataset.panel === 'table') {
      btn.setAttribute('aria-haspopup', canRun(state, 'deleteTable') ? 'menu' : 'dialog');
      continue;
    }
    // The code-block button (#1855) opens its language menu in a code block, and is disabled below.
    if (btn.dataset.panel === 'codeLanguage') updateCodeBlockButton(btn, state);
    // The listStyle button (#1856) runs no command: it is unavailable outside a list.
    if (btn.dataset.menu === 'listStyle') {
      updateListStyleButton(btn, state);
      continue;
    }
    const cmd = btn.dataset.command;
    if (!cmd) continue;

    const item = buttonItems.get(btn);
    if (!item) continue;
    // The element's own commands (#1868): the document cannot disable them, and the element keeps
    // their aria-pressed.
    if (item.host) continue;

    if (item.isActive) {
      const active = item.isActive(state);
      btn.classList.toggle('pdx-rt-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    setUnavailable(btn, item.isDisabled?.(state) ?? !canRun(state, cmd));
  }
}

/** The buttons each toolbar disabled for the source view, and only those: it gives them back (#1867). */
const heldBySource = new WeakMap<HTMLElement, Set<HTMLElement>>();

function setUnavailable(btn: HTMLElement, disabled: boolean): void {
  btn.classList.toggle('pdx-rt-disabled', disabled);
  if (disabled) btn.setAttribute('aria-disabled', 'true');
  else btn.removeAttribute('aria-disabled');
}

/**
 * A press on an aria-disabled button does nothing, whatever the button opens: the panel and popover
 * buttons had no unavailable state until the source view (#1867) gave every one of them one. In the
 * capture phase on the toolbar, before the button's own listeners; the mousedown still keeps the
 * focus where it is.
 */
function stopUnavailable(e: Event): void {
  const btn = (e.target as Element | null)?.closest?.('.pdx-rt-toolbar-btn');
  if (!btn || btn.getAttribute('aria-disabled') !== 'true') return;
  if (e.type === 'keydown' && (e as KeyboardEvent).key !== 'ArrowDown') return;
  e.preventDefault();
  e.stopImmediatePropagation();
}

/** Whether `command` can run in `state`: its dry run. The source view is the view's own, always available. */
function canRun(state: EditorState, command: string): boolean {
  if (command === 'toggleSource') return true;
  const fn = state.commands[command];
  return fn ? fn(state) : false;
}
