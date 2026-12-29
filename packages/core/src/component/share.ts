import { writeClipboard } from './clipboard';

/** Supply the public permalink explicitly. Its path, title and text should be safe to disclose. */
export interface ShareContent {
    url: string;
    /** Public permalink keys to retain, e.g. ['p']. All other query parameters are dropped. */
    publicQuery?: readonly string[];
    title?: string;
    text?: string;
}

export type ShareLinkChannel = 'email' | 'facebook' | 'linkedin' | 'whatsapp' | 'x'
    | 'telegram' | 'bluesky' | 'mastodon' | 'threads' | 'reddit' | 'pinterest' | 'tumblr' | 'line' | 'hackernews';
export type ShareAction = 'native' | 'copy';
export type ShareChannel = ShareLinkChannel | ShareAction;
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'unavailable';

/** The absolute HTTP(S) permalink, excluding credentials, fragments and all but explicitly named query keys. */
export function canonicalShareUrl(value: string, publicQuery?: readonly string[]): string | null {
    if (typeof value !== 'string' || !/^https?:\/\/[^/\\]/i.test(value) || /[\r\n\t\\]/.test(value)) return null;
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        // An incomplete CMS record must not break rendering the rest of the article.
        return null;
    }
    if (url.username || url.password) return null;
    if (Array.isArray(publicQuery) && publicQuery.length) {
        for (const key of new Set(url.searchParams.keys())) {
            if (!publicQuery.includes(key)) url.searchParams.delete(key);
        }
    } else url.search = '';
    url.hash = '';
    return url.href;
}

// URLSearchParams also replaces unpaired surrogates in truncated excerpts.
// Percent-encode spaces even for clients that read "+" literally in mailto URIs.
function query(params: Record<string, string>): string {
    return new URLSearchParams(params).toString().replace(/\+/g, '%20');
}

/** Build a composer link for an ordinary anchor, including in generated HTML. No browser API or network request. */
export function shareHref(channel: ShareLinkChannel, content: ShareContent): string | null {
    const url = canonicalShareUrl(content.url, content.publicQuery);
    if (!url) return null;
    const { title, text } = content;
    switch (channel) {
        case 'email': {
            const subject = title?.replace(/[\r\n]+/g, ' ');
            const body = text ? text.replace(/\r\n?|\n/g, '\r\n') + '\r\n\r\n' + url : url;
            return 'mailto:?' + query(subject ? { subject, body } : { body });
        }
        case 'facebook': return 'https://www.facebook.com/sharer/sharer.php?' + query({ u: url });
        case 'linkedin': return 'https://www.linkedin.com/sharing/share-offsite/?' + query({ url });
        case 'reddit': return 'https://www.reddit.com/submit?' + query(title ? { url, title } : { url });
        case 'hackernews': return 'https://news.ycombinator.com/submitlink?' + query({ u: url, t: title || '' });
        case 'tumblr': return 'https://www.tumblr.com/widgets/share/tool?' + query({ canonicalUrl: url, posttype: 'link', title: title || '' });
        case 'bluesky':
        case 'mastodon':
        case 'line':
        case 'whatsapp': {
            const base = channel === 'bluesky' ? 'https://bsky.app/intent/compose?'
                : channel === 'mastodon' ? 'https://share.joinmastodon.org/#'
                : channel === 'line' ? 'https://line.me/R/share?' : 'https://wa.me/?';
            return base + query({ text: [title, text, url].filter(Boolean).join('\n') });
        }
        case 'pinterest':
        case 'telegram':
        case 'threads':
        case 'x': {
            const message = [title, text].filter(Boolean).join('\n');
            if (channel === 'pinterest') return 'https://www.pinterest.com/pin/create/button/?' + query({ url, description: message });
            const base = channel === 'telegram' ? 'https://t.me/share/url?'
                : channel === 'threads' ? 'https://www.threads.com/intent/post?' : 'https://twitter.com/intent/tweet?';
            return base + query(message ? { url, text: message } : { url });
        }
        default: return null;
    }
}

/**
 * Run directly from a user gesture. Cancellation never writes to the clipboard.
 * Permission and clipboard errors reject. A native handoff does not confirm publication.
 */
export async function shareContent(action: ShareAction, content: ShareContent): Promise<ShareResult> {
    const url = canonicalShareUrl(content.url, content.publicQuery);
    if (!url) throw new TypeError('Expected an absolute HTTP(S) permalink without credentials');
    if (action === 'copy') {
        await writeClipboard(url);
        return 'copied';
    }
    if (action !== 'native' || typeof navigator === 'undefined' || !navigator.share) return 'unavailable';
    const data = { url, title: content.title, text: content.text };
    if (navigator.canShare && !navigator.canShare(data)) return 'unavailable';
    try {
        await navigator.share(data);
        return 'shared';
    } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
        throw error;
    }
}
