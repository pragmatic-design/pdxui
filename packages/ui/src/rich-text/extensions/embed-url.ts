// ── Video links ───────────────────────────────────────────────────
// The URL forms each provider of the allow-list recognises (#1872): the hosts it answers on and where a
// link puts the video's id. Read only when a video is inserted, by the video popover, so it is a chunk
// of its own; the ids' patterns, players and links are embed-providers.ts.

import { EMBED_PROVIDERS, type EmbedProvider, type EmbedRef } from './embed-providers.js';

interface LinkForms {
  readonly hosts: ReadonlySet<string>;
  /** The id a URL on one of its hosts names, or null for one of its pages that is not a video. */
  readonly idIn: (url: URL) => string | null;
}

/** The path's segments, without the empty ones a leading or trailing slash leaves. */
const segments = (url: URL): string[] => url.pathname.split('/').filter(Boolean);

const LINK_FORMS: Readonly<Record<EmbedProvider, LinkForms>> = {
  youtube: {
    hosts: new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com']),
    idIn(url) {
      const path = segments(url);
      // youtu.be/<id>
      if (url.hostname === 'youtu.be') return path.length === 1 ? path[0] : null;
      // youtube.com/watch?v=<id>
      if (path.length === 1 && path[0] === 'watch') return url.searchParams.get('v');
      // youtube.com/shorts/<id>, youtube.com/embed/<id>
      if (path.length === 2 && (path[0] === 'shorts' || path[0] === 'embed')) return path[1];
      return null;
    },
  },
  vimeo: {
    hosts: new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']),
    idIn(url) {
      const path = segments(url);
      // player.vimeo.com/video/<id>
      if (url.hostname === 'player.vimeo.com') return path.length === 2 && path[0] === 'video' ? path[1] : null;
      // vimeo.com/<id>
      return path.length === 1 ? path[0] : null;
    },
  },
};

/** The video an address names, or null for any address the list does not recognise. */
export function parseEmbedUrl(input: string): EmbedRef | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    // Not an address at all: nothing to embed.
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  for (const provider of Object.keys(LINK_FORMS) as EmbedProvider[]) {
    const forms = LINK_FORMS[provider];
    if (!forms.hosts.has(url.hostname)) continue;
    const id = forms.idIn(url);
    return id !== null && EMBED_PROVIDERS[provider].id.test(id) ? { provider, id } : null;
  }
  return null;
}
