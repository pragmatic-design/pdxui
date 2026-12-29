import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/share/pdx-share.pdx';
import { socialProfiles } from '../../src/share/profiles';

const url = 'https://example.org/news?private=42#draft';
const canonical = 'https://example.org/news';

async function mount(channels: string[]) {
    const host = Object.assign(document.createElement('pdx-share'), { url, channels });
    const results: unknown[] = [];
    const errors: unknown[] = [];
    host.addEventListener('pdx-share', e => results.push((e as CustomEvent).detail));
    host.addEventListener('pdx-error', e => errors.push((e as CustomEvent).detail));
    document.body.append(host);
    await tick(8);
    return { host, results, errors };
}

it('shares only named public query keys', async () => {
    const { host } = await mount(['linkedin']);
    Object.assign(host, { url: 'https://site.test/?p=42&private=1', publicQuery: ['p'] });
    await tick(8);
    expect(new URL(host.querySelector('a')!.href).searchParams.get('url')).toBe('https://site.test/?p=42');
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('keeps explicit HTTPS profiles, their public account IDs and local icons', () => {
    const links = socialProfiles([
        { network: 'instagram', url: 'https://www.instagram.com/example/' },
        { network: 'instagram', url: 'https://www.instagram.com/example/' },
        { network: 'linkedin', url: 'https://user:pass@example.org' },
        { network: 'github', url: 'javascript:alert(1)' },
        { network: 'github', url: 'https://[' },
        { network: 'hackernews', url: 'https://news.ycombinator.com/user?id=example' },
    ]);
    expect(links.map(link => link.name)).toEqual(['Instagram', 'Hacker News']);
    expect(links[1].url).toContain('?id=example');
    expect(links.every(link => link.svg.startsWith('<svg'))).toBe(true);
});

it('offers the additional composers as labelled, isolated links with local icons', async () => {
    const { host } = await mount(['telegram', 'bluesky', 'mastodon', 'threads', 'reddit', 'pinterest', 'tumblr', 'line', 'hackernews']);
    const links = Array.from(host.querySelectorAll('a'));
    expect(links.map(a => a.getAttribute('aria-label'))).toEqual([
        'Telegram', 'Bluesky', 'Mastodon', 'Threads', 'Reddit', 'Pinterest', 'Tumblr', 'LINE', 'Hacker News',
    ]);
    for (const a of links) {
        expect(a.rel).toBe('noopener noreferrer');
        expect(a.querySelector('svg')).not.toBeNull();
        expect(decodeURIComponent(a.href)).toContain(canonical);
    }
});

it('preserves order, omits duplicates and unknown channels, and keeps labels with icons alone', async () => {
    const { host } = await mount(['email', 'linkedin', 'copy', 'linkedin', 'unsupported', 'x']);
    host.setAttribute('icon-only', '');
    await tick(6);
    const actions = Array.from(host.querySelectorAll('button,a'));
    expect(actions.map(a => a.getAttribute('aria-label'))).toEqual(['Email', 'LinkedIn', 'Copy link', 'X']);
    expect(actions.every(a => a.querySelector('svg'))).toBe(true);
    expect(host.querySelector('a')?.href).toBe('mailto:?body=' + encodeURIComponent(canonical));
    expect(host.querySelectorAll('a[target="_blank"][rel="noopener noreferrer"]')).toHaveLength(2);
    expect(host.innerHTML).not.toContain('private=42');
    host.url = 'javascript:alert(1)';
    await tick(6);
    expect(host.querySelectorAll('a,button')).toHaveLength(0);
    expect(host.textContent).toContain('Invalid link');
});

it('only reports an opening request for a link, never a successful publication', async () => {
    const { host, results } = await mount(['facebook']);
    const link = host.querySelector('a')!;
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    expect(results).toEqual([{ channel: 'facebook', result: 'link' }]);
});

it('exposes a selectable permalink after a denied copy and recovers on retry', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('blocked')).mockResolvedValue(undefined);
    const { host, results, errors } = await mount(['copy']);
    host.querySelector('button')!.click();
    await tick(8);
    expect(errors).toEqual([{ channel: 'copy', error: expect.any(Error) }]);
    expect(host.querySelector('input')?.value).toBe(canonical);
    expect(host.querySelector('input')?.readOnly).toBe(true);
    host.querySelector('button')!.click();
    await tick(8);
    expect(write).toHaveBeenLastCalledWith(canonical);
    expect(results).toEqual([{ channel: 'copy', result: 'copied' }]);
    expect(host.querySelector('input')).toBeNull();
    expect(host.querySelector('[aria-live]')?.textContent).toContain('Copied');
});

it('ignores a stale native result after a change of article or unmount', async () => {
    let finish!: () => void;
    const share = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    vi.stubGlobal('navigator', { share });
    const { host, results } = await mount(['native']);
    host.querySelector('button')!.click();
    host.querySelector('button')!.click();
    expect(share).toHaveBeenCalledTimes(1);
    host.url = 'https://example.org/next';
    await tick(6);
    const first = finish;
    host.querySelector('button')!.click();
    expect(share).toHaveBeenCalledTimes(2);
    first();
    await tick(6);
    expect(results).toEqual([]);
    host.remove();
    await tick(6);
    finish();
    await tick(6);
    expect(results).toEqual([]);
});
