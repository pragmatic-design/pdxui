// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { canonicalShareUrl, shareContent, shareHref } from '../src/index';

const article = {
    url: 'https://example.org/caffè?session=private&lang=it#fragment',
    title: 'R&D + 50% — 星',
    text: 'First line\nSecond? #research & work',
};
it('allows a public page key without forwarding other query parameters or fragments', async () => {
    const content = { url: 'https://site.test/index.php?p=42&token=secret&p=43#draft', publicQuery: ['p'] };
    const publicUrl = 'https://site.test/index.php?p=42&p=43';
    expect(new URL(shareHref('linkedin', content)!).searchParams.get('url')).toBe(publicUrl);
    const share = vi.fn();
    vi.stubGlobal('navigator', { share });
    await shareContent('native', content);
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: publicUrl }));
});

const clean = 'https://example.org/caff%C3%A8';
afterEach(() => vi.unstubAllGlobals());

it('builds the same public address on the server without reading a browser location', () => {
    expect(canonicalShareUrl(article.url)).toBe(clean);
    expect(shareHref('linkedin', article)).toBe('https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(clean));
    expect(shareHref('facebook', article)).toBe('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(clean));
    const message = new URL(shareHref('whatsapp', article)!);
    expect(message.origin + message.pathname).toBe('https://wa.me/');
    expect(message.searchParams.get('text')).toBe(article.title + '\n' + article.text + '\n' + clean);
    const post = new URL(shareHref('x', article)!);
    expect(post.origin + post.pathname).toBe('https://twitter.com/intent/tweet');
    expect(post.searchParams.get('url')).toBe(clean);
    expect(post.searchParams.get('text')).toBe(article.title + '\n' + article.text);
    expect(shareHref('x', { url: clean })).toBe('https://twitter.com/intent/tweet?url=' + encodeURIComponent(clean));
});

it('encodes the public link once for each composer, including the Mastodon fragment', () => {
    const message = article.title + '\n' + article.text;
    const text = message + '\n' + clean;
    for (const [channel, base, params] of [
        ['telegram', 'https://t.me/share/url', { url: clean, text: message }],
        ['bluesky', 'https://bsky.app/intent/compose', { text }],
        ['mastodon', 'https://share.joinmastodon.org/', { text }],
        ['threads', 'https://www.threads.com/intent/post', { url: clean, text: message }],
        ['reddit', 'https://www.reddit.com/submit', { url: clean, title: article.title }],
        ['pinterest', 'https://www.pinterest.com/pin/create/button/', { url: clean, description: message }],
        ['tumblr', 'https://www.tumblr.com/widgets/share/tool', { canonicalUrl: clean, posttype: 'link', title: article.title }],
        ['line', 'https://line.me/R/share', { text }],
        ['hackernews', 'https://news.ycombinator.com/submitlink', { u: clean, t: article.title }],
    ] as const) {
        const link = new URL(shareHref(channel, article)!);
        expect(link.origin + link.pathname).toBe(base);
        const actual = channel === 'mastodon' ? new URLSearchParams(link.hash.slice(1)) : link.searchParams;
        expect(Object.fromEntries(actual)).toEqual(params);
        expect(link.href).not.toContain('private');
        expect(shareHref(channel, { url: clean })).not.toContain('undefined');
        expect(shareHref(channel, { url: 'javascript:alert(1)' })).toBeNull();
    }
});

it('keeps newlines out of mail headers and percent-encodes text exactly once', () => {
    const draft = shareHref('email', { ...article, title: 'R&D + 50%\r\nBcc: other@example.org' })!;
    expect(draft.startsWith('mailto:?subject=R%26D%20%2B%2050%25%20Bcc')).toBe(true);
    const params = new URL(draft).searchParams;
    expect([...params.keys()]).toEqual(['subject', 'body']);
    expect(params.get('subject')).toBe('R&D + 50% Bcc: other@example.org');
    expect(params.get('body')).toBe('First line\r\nSecond? #research & work\r\n\r\n' + clean);
    expect(shareHref('email', { url: clean })).toBe('mailto:?body=' + encodeURIComponent(clean));
    expect(new URL(shareHref('email', { url: clean, text: '\ud800' })!).searchParams.get('body')).toContain('\ufffd');
});

it.each(['', 'javascript:alert(1)', 'data:text/plain,no', 'file:///local', '/article', '//example.org', 'http://', 'https://user:pass@example.org/p', 'https://example.org/\nprivate'])('rejects a non-public or ambiguous input %s before invoking any browser API', async url => {
    const share = vi.fn(), writeText = vi.fn();
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    expect(canonicalShareUrl(url)).toBeNull();
    expect(shareHref('email', { url })).toBeNull();
    await expect(shareContent('native', { url })).rejects.toThrow(TypeError);
    await expect(shareContent('copy', { url })).rejects.toThrow(TypeError);
    expect(share).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
});

it('uses the native gesture synchronously and never copies after cancellation or denial', async () => {
    const share = vi.fn().mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new DOMException('Closed', 'AbortError'))
        .mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    const result = shareContent('native', article);
    expect(share).toHaveBeenCalledWith({ ...article, url: clean });
    await expect(result).resolves.toBe('shared');
    await expect(shareContent('native', article)).resolves.toBe('cancelled');
    await expect(shareContent('native', article)).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(writeText).not.toHaveBeenCalled();
});

it('reports missing capabilities and only copies the canonical URL on a separate request', async () => {
    vi.stubGlobal('navigator', undefined);
    await expect(shareContent('native', article)).resolves.toBe('unavailable');
    const share = vi.fn(), canShare = vi.fn(() => false);
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('blocked'));
    vi.stubGlobal('navigator', { share, canShare, clipboard: { writeText } });
    await expect(shareContent('native', article)).resolves.toBe('unavailable');
    expect(canShare).toHaveBeenCalledWith({ ...article, url: clean });
    expect(share).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
    await expect(shareContent('copy', article)).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(clean);
    await expect(shareContent('copy', article)).rejects.toThrow('blocked');
});
