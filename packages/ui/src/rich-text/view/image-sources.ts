// ── Image sources ─────────────────────────────────────────────────
// The image popover's tabs beside the address when the editor has a file provider (#1712).
// - Upload: a file field and a drop zone, images only; the file is uploaded to `/images`, then inserted.
// - Browse: pdx-file-manager as a single picker of images over the same provider; a pick inserts it.
// Both ask for the text alternative as the address form does: required, unless the image is decorative.
// The image loads from what the provider gives for it (`imageSrc`): its URL, or its content as data up to
// 1 MiB; one over the limit is refused, said beside the file.

import type { FileEntry, FileProvider } from '../../shared/file-provider';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import '../../file-manager/pdx-file-manager.pdx';
import type { ImageInput } from '../commands/image.js';
import { popoverField } from './editor-popover.js';
import { altFields, formActions, type ImageSource } from './image-popover.js';
import { uploadImage, imageSrc, fill } from './image-files.js';

const str = (key: string) => (): string => uiString('rich-text', key);
const LIMIT_TEXT = '1 MB';

/** Upload and Browse over `provider`. */
export function imageSources(provider: FileProvider): ImageSource[] {
  return [
    { label: str('imageUpload'), render: (panel, insert, cancel, signal) => panel.append(uploadForm(provider, insert, cancel, signal)) },
    { label: str('imageBrowse'), render: (panel, insert, cancel, signal) => panel.append(...browsePanel(provider, insert, cancel, signal)) },
  ];
}

/** An image file, or null for anything else. */
function imageOf(files: FileList | readonly File[] | null | undefined): File | null {
  return Array.from(files ?? []).find((file) => file.type.startsWith('image/')) ?? null;
}

/** Why the image did not go in, as the field can say it. */
function failure(name: string, error: unknown): string {
  return fill(uiString('rich-text', 'imageUploadFailed'), { name, reason: error instanceof Error ? error.message : String(error) });
}

function uploadForm(provider: FileProvider, insert: (image: ImageInput) => boolean, cancel: () => void, signal: AbortSignal): HTMLFormElement {
  const form = document.createElement('form');
  form.className = 'pdx-rt-image-form pdx-rt-image-upload';
  form.noValidate = true;

  const file = popoverField('file', str('imageFile'), 'file');
  file.input.accept = 'image/*';
  let chosen: File | null = null;
  file.input.addEventListener('change', () => {
    chosen = imageOf(file.input.files);
    file.refuse(null);
  });

  // The drop zone: a file dropped on it is the one chosen.
  const drop = document.createElement('div');
  drop.className = 'pdx-rt-image-drop';
  drop.textContent = uiString('rich-text', 'imageDrop');
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('pdx-rt-image-drop-over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('pdx-rt-image-drop-over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('pdx-rt-image-drop-over');
    const dropped = imageOf(e.dataTransfer?.files);
    if (!dropped) return;
    chosen = dropped;
    drop.textContent = dropped.name;
    file.refuse(null);
  });

  const alt = altFields();
  const actions = formActions(cancel);
  const submit = actions.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const refused: HTMLInputElement[] = [];
    if (!chosen) { file.refuse(uiString('rich-text', 'imageFileRequired')); refused.push(file.input); }
    const text = alt.read();
    if (text === null) refused.push(alt.input);
    if (refused.length > 0 || !chosen) {
      refused[0]?.focus();
      return;
    }
    const picked = chosen;
    submit.disabled = true;
    void uploadImage(provider, picked, { signal })
      .then((entry) => imageSrc(provider, entry.path, signal))
      .then((src) => {
        if (signal.aborted) return;
        if (src === null) file.refuse(fill(uiString('rich-text', 'imageTooLarge'), { name: picked.name, size: LIMIT_TEXT }));
        else if (!insert({ src, alt: text })) file.refuse(uiString('rich-text', 'invalidUrl'));
      }, (error: unknown) => { if (!signal.aborted) file.refuse(failure(picked.name, error)); })
      .finally(() => { submit.disabled = false; });
  });

  form.append(file.row, drop, ...alt.rows, actions);
  return form;
}

type Picker = HTMLElement & { provider: FileProvider | null; pick: boolean; filter: string; selectionMode: string };

function browsePanel(provider: FileProvider, insert: (image: ImageInput) => boolean, cancel: () => void, signal: AbortSignal): HTMLElement[] {
  const manager = document.createElement('pdx-file-manager') as Picker;
  manager.className = 'pdx-rt-image-browse';
  manager.provider = provider;
  manager.pick = true;
  manager.selectionMode = 'single';
  manager.filter = 'image/*';
  manager.setAttribute('show-tree', 'false');

  const alt = altFields();
  const error = document.createElement('p');
  error.className = 'pdx-rt-popover-error';
  error.setAttribute('role', 'alert');
  error.hidden = true;
  const say = (message: string | null): void => {
    error.textContent = message ?? '';
    error.hidden = !message;
  };

  let selected = 0;
  manager.addEventListener('pdx-pick', (e) => {
    const entry = (e as CustomEvent<{ entries: FileEntry[] }>).detail.entries[0];
    if (!entry) return;
    say(null);
    const text = alt.read();
    if (text === null) {
      alt.input.focus();
      return;
    }
    const ticket = ++selected;
    void imageSrc(provider, entry.path, signal).then((src) => {
      if (ticket !== selected || signal.aborted) return;
      if (src === null) say(fill(uiString('rich-text', 'imageTooLarge'), { name: entry.name, size: LIMIT_TEXT }));
      else if (!insert({ src, alt: text })) say(uiString('rich-text', 'invalidUrl'));
    }, (failed: unknown) => { if (ticket === selected && !signal.aborted) say(failure(entry.name, failed)); });
  });

  // The picker's Choose inserts; the panel's own Cancel closes like the other tabs.
  const actions = document.createElement('div');
  actions.className = 'pdx-rt-popover-actions';
  const cancelButton = formActions(cancel).querySelector<HTMLButtonElement>('.pdx-rt-popover-cancel')!;
  actions.append(cancelButton);
  return [manager, ...alt.rows, error, actions];
}
