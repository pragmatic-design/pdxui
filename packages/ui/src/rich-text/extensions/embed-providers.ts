// ── Video providers ───────────────────────────────────────────────
// The allow-list of the videos pdx-rich-text embeds (#1872): for each provider the pattern of its video
// ids, the player the view frames and the link the value carries. Nothing else is embedded: no free
// URL, no other host. The value never holds an iframe; the view builds one from here, from a provider
// and an id that matched. The URL forms each provider recognises are in embed-url.ts, a chunk loaded by
// the video popover: an editor that only shows a video does not carry them.

export type EmbedProvider = 'youtube' | 'vimeo';

/** A video the allow-list recognised. */
export interface EmbedRef {
  readonly provider: EmbedProvider;
  readonly id: string;
}

interface ProviderSpec {
  /** The provider's name, in the iframe's title and the popover. */
  readonly name: string;
  /** What one of its video ids looks like, whole. */
  readonly id: RegExp;
  readonly player: (id: string) => string;
  readonly link: (id: string) => string;
}

export const EMBED_PROVIDERS: Readonly<Record<EmbedProvider, ProviderSpec>> = {
  youtube: {
    name: 'YouTube',
    id: /^[A-Za-z0-9_-]{11}$/,
    player: (id) => `https://www.youtube-nocookie.com/embed/${id}`,
    link: (id) => `https://www.youtube.com/watch?v=${id}`,
  },
  vimeo: {
    name: 'Vimeo',
    id: /^\d{1,12}$/,
    player: (id) => `https://player.vimeo.com/video/${id}`,
    link: (id) => `https://vimeo.com/${id}`,
  },
};

/** Whether `provider` is on the list and `id` is one of its video ids. */
export function isEmbed(provider: unknown, id: unknown): provider is EmbedProvider {
  return typeof provider === 'string' && typeof id === 'string'
    && Object.prototype.hasOwnProperty.call(EMBED_PROVIDERS, provider)
    && EMBED_PROVIDERS[provider as EmbedProvider].id.test(id);
}

/** The player the view frames, and the link the value carries: only for a video that matched. */
export function embedPlayerUrl(ref: EmbedRef): string {
  return EMBED_PROVIDERS[ref.provider].player(ref.id);
}

export function embedLinkUrl(ref: EmbedRef): string {
  return EMBED_PROVIDERS[ref.provider].link(ref.id);
}

/** The value of the link's `data-pdx-embed`, `<provider>:<id>`, read back as the video it names. */
export function parseEmbedAttr(value: string | null): EmbedRef | null {
  const at = value?.indexOf(':') ?? -1;
  if (!value || at < 0) return null;
  const provider = value.slice(0, at);
  const id = value.slice(at + 1);
  return isEmbed(provider, id) ? { provider, id } : null;
}
