// ── Image files ───────────────────────────────────────────────────
// Where an image file goes (#1712). With a file provider it is uploaded to `/images`, created when
// missing, and the image loads from what the provider gives for it: its URL, or its content as a
// `data:` URL up to 1 MiB. Without one, a pasted or dropped image goes in as a `data:` URL up to the
// same limit, and a larger one is refused. A file's name is never its text alternative: a pasted image
// has none (`alt` null) until the image toolbar's "Alt text" gives it.
//
// A pasted image uploads while the user keeps writing: a line under the editing area names the file,
// shows how far it has come and cancels it, and the image goes in when the upload ends, where the paste
// was, that position carried through every edit made meanwhile. The value never holds an image that has
// not finished uploading. A failure inserts nothing and says why in a toast.

import type { FileEntry, FileProvider, FileUploadOptions } from '../../shared/file-provider';
import { FileProviderError } from '../../shared/file-provider';
import { toast } from '../../toast/toast-service';
import { uiString, uiText, uiAttr } from '../../shared/i18n';
import '../rich-text-strings';
import '@pdxui/design/surfaces/buttons.css';
import { insertImageBlock, type ImageInput } from '../commands/image.js';
import type { EditorStateRef, TransactionRef } from '../state/plugin.js';
import type { Pos } from '../model/types.js';

/** The folder images are uploaded to. */
export const IMAGE_FOLDER = '/images';

/** The largest image that goes into the value as a `data:` URL: 1 MiB. */
export const DATA_URL_LIMIT = 1024 * 1024;

/** The limit as the messages say it. */
const LIMIT_TEXT = '1 MB';

/** A position the editor carries through every edit until it is let go. */
export interface TrackedPos {
  readonly pos: Pos;
  release(): void;
}

/** What inserting image files needs of the editor. */
export interface ImageFilesHost {
  readonly state: EditorStateRef;
  dispatch(tr: TransactionRef): void;
  /** The line under the editing area that shows uploads, `role="status"`, hidden while empty. */
  readonly uploadLine: HTMLElement;
  readonly fileProvider: FileProvider | null;
  trackPos(pos: Pos): TrackedPos;
}

/** A file's content as a `data:` URL. */
export function readDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Upload `file` to the images folder, creating the folder when it is missing. */
export async function uploadImage(provider: FileProvider, file: File, options?: FileUploadOptions): Promise<FileEntry> {
  try {
    await provider.stat(IMAGE_FOLDER);
  } catch (error) {
    if (!(error instanceof FileProviderError && error.code === 'not-found')) throw error;
    options?.signal?.throwIfAborted();
    await provider.createFolder(IMAGE_FOLDER);
  }
  options?.signal?.throwIfAborted();
  return provider.upload(IMAGE_FOLDER, file, options);
}

/**
 * The address the image at `path` loads from: the provider's URL, or its content as a `data:` URL when
 * it gives the content and that is within the limit. Null for content over the limit.
 */
export async function imageSrc(provider: FileProvider, path: string, signal?: AbortSignal): Promise<string | null> {
  signal?.throwIfAborted();
  const content = await provider.download(path, { signal });
  signal?.throwIfAborted();
  if (typeof content === 'string') return content;
  return content.size > DATA_URL_LIMIT ? null : readDataURL(content);
}

/** `template` with each `{key}` replaced. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
}

/** Why an upload failed, as the provider said it. */
function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Insert `image` after the block holding `at`, or at the end when the document has grown shorter than
 * `at`. False when its address is one it may not load.
 */
function insertAt(host: ImageFilesHost, image: ImageInput, at: Pos): boolean {
  return insertImageBlock(image, at)(host.state, (tr) => host.dispatch(tr));
}

/**
 * Put pasted or dropped image files into the editor at `at`: uploaded through the provider when there
 * is one, inline as `data:` URLs otherwise. Takes ownership of `at` and releases it.
 */
export function insertImageFiles(host: ImageFilesHost, files: readonly File[], at: TrackedPos): void {
  const images = files.filter((file) => file.type.startsWith('image/'));
  const provider = host.fileProvider;
  let left = images.length;
  const done = (): void => { if (--left <= 0) at.release(); };
  if (left === 0) { at.release(); return; }
  for (const file of images) {
    if (provider) void uploadPasted(host, provider, file, at).finally(done);
    else void inlinePasted(host, file, at).finally(done);
  }
}

/** A pasted image without a provider: a `data:` URL within the limit, refused over it. */
async function inlinePasted(host: ImageFilesHost, file: File, at: TrackedPos): Promise<void> {
  if (file.size > DATA_URL_LIMIT) {
    toast.error(fill(uiString('rich-text', 'imageTooLarge'), { name: file.name, size: LIMIT_TEXT }));
    return;
  }
  const src = await readDataURL(file);
  insertAt(host, { src, alt: null }, at.pos);
}

/** A pasted image with a provider: uploaded, the line under the editor showing it, then inserted. */
async function uploadPasted(host: ImageFilesHost, provider: FileProvider, file: File, at: TrackedPos): Promise<void> {
  const controller = new AbortController();
  const row = uploadRow(host, file, () => controller.abort());
  try {
    const entry = await uploadImage(provider, file, {
      signal: controller.signal,
      onProgress: ({ loaded, total }) => row.progress(total > 0 ? loaded / total : null),
    });
    if (controller.signal.aborted) return;
    const src = await imageSrc(provider, entry.path, controller.signal);
    if (controller.signal.aborted) return;
    if (src === null) {
      toast.error(fill(uiString('rich-text', 'imageTooLarge'), { name: file.name, size: LIMIT_TEXT }));
      return;
    }
    insertAt(host, { src, alt: null }, at.pos);
  } catch (error) {
    // A cancel is what the user asked for: nothing to say.
    if (!controller.signal.aborted) {
      toast.error(fill(uiString('rich-text', 'imageUploadFailed'), { name: file.name, reason: reason(error) }));
    }
  } finally {
    row.remove();
  }
}

interface UploadRow {
  progress(fraction: number | null): void;
  remove(): void;
}

/** A row of the upload line, which shows while it has one. */
function uploadRow(host: ImageFilesHost, file: File, cancel: () => void): UploadRow {
  const line = host.uploadLine;
  const row = document.createElement('div');
  row.className = 'pdx-rt-upload-row';
  const label = document.createElement('span');
  label.className = 'pdx-rt-upload-name';
  uiText(label, () => fill(uiString('rich-text', 'imageUploading'), { name: file.name }));
  const bar = document.createElement('progress');
  bar.className = 'pdx-rt-upload-progress';
  bar.max = 1;
  // Indeterminate until the provider says how far it has come.
  bar.removeAttribute('value');
  uiAttr(bar, 'aria-label', () => fill(uiString('rich-text', 'imageUploading'), { name: file.name }));
  const stop = document.createElement('button');
  stop.type = 'button';
  stop.className = 'pdx-ghost pdx-rt-upload-cancel';
  stop.setAttribute('size', 'sm');
  uiText(stop, () => uiString('rich-text', 'cancelUpload'));
  stop.addEventListener('click', () => {
    cancel();
    remove();
  });
  row.append(label, bar, stop);
  line.append(row);
  line.hidden = false;
  const remove = (): void => {
    row.remove();
    line.hidden = line.childElementCount === 0;
  };
  return {
    progress(fraction) {
      if (fraction === null) bar.removeAttribute('value');
      else bar.value = fraction;
    },
    remove,
  };
}
