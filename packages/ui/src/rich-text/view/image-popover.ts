// ── Image popover ─────────────────────────────────────────────────
// The toolbar's image button (#1697): an image's address, its text alternative — required, unless the
// image is marked decorative, which writes alt="" — and an optional width. Enter inserts, Escape
// cancels.
//
// Other sources of an image (an upload, a file browser) are tabs beside the address: each is given as
// a `source`, which renders its own panel and inserts through the function it is handed. With none
// there is no tab list, only the address form.

import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import { insertImageBlock, safeImageSrc, type ImageInput } from '../commands/image.js';
import { openEditorPopover, popoverField, popoverTitle, popoverButton, popoverTabs, type EditorHandle } from './editor-popover.js';

const str = (key: string) => (): string => uiString('rich-text', key);

/** Another place an image can come from, shown as a tab of the popover. */
export interface ImageSource {
  /** The tab's name. */
  readonly label: () => string;
  /** Fill the tab's panel, the first time the tab is chosen; `insert` puts the image in and closes. */
  render(panel: HTMLElement, insert: (image: ImageInput) => void): void;
}

export interface ImagePopoverOptions {
  readonly sources?: readonly ImageSource[];
  readonly onClose?: () => void;
}

/** Open the image popover at the editor's selection. */
export function openImagePopover(editor: EditorHandle, options: ImagePopoverOptions = {}): void {
  openEditorPopover(editor, {
    className: 'pdx-rt-image-popover',
    onClose: options.onClose,
    build(content, close) {
      const insert = (image: ImageInput): boolean => {
        const done = insertImageBlock(image)(editor.state, (tr) => editor.dispatch(tr));
        if (done) close();
        return done;
      };
      const form = urlForm(insert, () => close());
      const sources = options.sources ?? [];
      content.append(popoverTitle(str('image')));
      if (sources.length === 0) {
        content.append(form.element);
        return form.focus;
      }
      content.append(popoverTabs([
        { label: str('imageFromUrl'), render: (panel) => panel.append(form.element) },
        ...sources.map((source) => ({ label: source.label, render: (panel: HTMLElement) => source.render(panel, (image) => { insert(image); }) })),
      ]));
      return form.focus;
    },
  });
}

/** The address form: URL, alt text or decorative, width. */
function urlForm(insert: (image: ImageInput) => boolean, cancel: () => void): { element: HTMLFormElement; focus: HTMLElement } {
  const form = document.createElement('form');
  form.className = 'pdx-rt-image-form';
  form.noValidate = true;

  const src = popoverField('src', str('imageUrl'), 'url');
  const alt = popoverField('alt', str('imageAlt'));
  const decorative = popoverField('decorative', str('imageDecorative'), 'checkbox');
  const width = popoverField('width', str('imageWidth'), 'number');
  width.input.min = '1';
  width.input.step = '1';
  width.input.inputMode = 'numeric';

  // A decorative image has no text alternative to give: the field is out of the way.
  decorative.input.addEventListener('change', () => {
    alt.input.disabled = decorative.input.checked;
    if (decorative.input.checked) alt.refuse(null);
  });
  src.input.addEventListener('input', () => src.refuse(null));
  alt.input.addEventListener('input', () => alt.refuse(null));
  width.input.addEventListener('input', () => width.refuse(null));

  const actions = document.createElement('div');
  actions.className = 'pdx-rt-popover-actions';
  const cancelButton = popoverButton('pdx-rt-popover-cancel', str('cancel'));
  cancelButton.addEventListener('click', cancel);
  actions.append(popoverButton('pdx-rt-popover-apply', str('insert'), 'submit'), cancelButton);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const address = src.input.value.trim();
    const text = decorative.input.checked ? '' : alt.input.value.trim();
    const size = width.input.value.trim() === '' ? null : Number(width.input.value);
    // Every refused field says why at once; the focus goes to the first.
    const refused: HTMLInputElement[] = [];
    if (!safeImageSrc(address)) { src.refuse(uiString('rich-text', 'invalidUrl')); refused.push(src.input); }
    if (!decorative.input.checked && !text) { alt.refuse(uiString('rich-text', 'altRequired')); refused.push(alt.input); }
    if (size !== null && !(Number.isInteger(size) && size > 0)) { width.refuse(uiString('rich-text', 'invalidWidth')); refused.push(width.input); }
    if (refused.length > 0) {
      refused[0].focus();
      return;
    }
    insert({ src: address, alt: text, width: size });
  });

  form.append(src.row, alt.row, decorative.row, width.row, actions);
  return { element: form, focus: src.input };
}
