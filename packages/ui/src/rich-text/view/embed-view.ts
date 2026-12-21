// ── Embed view ────────────────────────────────────────────────────
// The player of a video from the allow-list (#1872), in the 16:9 frame the view draws for the node: an
// iframe built from the provider and the id alone, never from an address the document holds. A node
// whose id is not its provider's leaves the frame empty. Like an image the video is an atom the caret
// cannot enter, with a toolbar that removes it; it has no size to drag and no caption. A chunk of its
// own, loaded with the first video an editor draws.

import { GLYPH_CLOSE, glyphElement } from '../../shared/glyph-data';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import type { DocNode } from '../model/types.js';
import { EMBED_PROVIDERS, embedPlayerUrl, isEmbed, type EmbedProvider } from '../extensions/embed-providers.js';

/** The title of a provider's player: what a screen reader names the frame. */
export function videoTitle(provider: EmbedProvider): string {
  return uiString('rich-text', 'videoTitle').replace('{provider}', EMBED_PROVIDERS[provider].name);
}

/** Put the player of `node` in `frame`, and the button that removes it (`remove`) in `figure`. */
export function fillEmbed(figure: HTMLElement, frame: HTMLElement, node: DocNode, remove: () => void): void {
  const { provider, id } = node.attrs;
  if (!isEmbed(provider, id)) return;
  figure.dataset.provider = provider;

  const player = document.createElement('iframe');
  player.src = embedPlayerUrl({ provider, id: id as string });
  // Scripts and their own origin: what both players need to play, measured in Chromium (#1872), and
  // nothing else — no top navigation, no popups, no forms, no presentation. Fullscreen is the allow list's.
  player.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  player.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  player.setAttribute('allow', 'fullscreen; picture-in-picture');
  player.setAttribute('loading', 'lazy');
  player.title = videoTitle(provider);
  frame.appendChild(player);

  // Shown while the pointer is over the video or the player has the focus, and hidden when read-only.
  const toolbar = document.createElement('div');
  toolbar.classList.add('pdx-rt-image-toolbar', 'pdx-rt-embed-toolbar');
  const del = document.createElement('button');
  del.type = 'button';
  del.replaceChildren(glyphElement(GLYPH_CLOSE));
  const removeName = uiString('rich-text', 'removeVideo');
  del.title = removeName;
  del.setAttribute('aria-label', removeName);
  del.classList.add('pdx-rt-image-align-btn', 'pdx-rt-embed-del');
  del.addEventListener('mousedown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    remove();
  });
  toolbar.appendChild(del);
  figure.appendChild(toolbar);
}
