// ── Video popover ─────────────────────────────────────────────────
// The toolbar's video button (#1872), in the pattern of the link popover: one field, the video's
// address. The provider is recognised as the address is typed and named under the field; an address
// the allow-list does not recognise says so and inserts nothing. Enter inserts, Escape cancels.

import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import { insertEmbedBlock } from '../commands/embed.js';
import { parseEmbedUrl } from '../extensions/embed-url.js';
import { openEditorPopover, popoverField, popoverTitle, type EditorHandle } from './editor-popover.js';
import { formActions } from './image-popover.js';
import { videoTitle } from './embed-view.js';

const str = (key: string) => (): string => uiString('rich-text', key);

/** Open the video popover at the editor's selection. */
export function openVideoPopover(editor: EditorHandle, onClose?: () => void): void {
  openEditorPopover(editor, {
    className: 'pdx-rt-video-popover',
    onClose,
    build(content, close) {
      const form = document.createElement('form');
      form.className = 'pdx-rt-video-form';
      form.noValidate = true;

      const url = popoverField('url', str('videoUrl'), 'url');
      // The provider the address was recognised as, said as it is typed.
      const provider = document.createElement('p');
      provider.className = 'pdx-rt-video-provider';
      provider.setAttribute('aria-live', 'polite');

      /** The video the field names, naming its provider or saying why the address is refused. */
      const recognise = (): ReturnType<typeof parseEmbedUrl> => {
        const address = url.input.value.trim();
        const ref = address ? parseEmbedUrl(address) : null;
        provider.textContent = ref ? videoTitle(ref.provider) : '';
        url.refuse(address && !ref ? uiString('rich-text', 'videoUnsupported') : null);
        return ref;
      };
      url.input.addEventListener('input', () => { recognise(); });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const ref = recognise();
        if (!ref) {
          if (!url.input.value.trim()) url.refuse(uiString('rich-text', 'videoUnsupported'));
          url.input.focus();
          return;
        }
        if (insertEmbedBlock(url.input.value)(editor.state, (tr) => editor.dispatch(tr))) close();
      });

      form.append(url.row, provider, formActions(() => close()));
      content.append(popoverTitle(str('video')), form);
      return url.input;
    },
  });
}
