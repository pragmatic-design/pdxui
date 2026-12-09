// pdx-notification-center (#1700): an inbox over a notifications provider. A bell with the unread
// count, a panel with the notifications grouped by day, All / Unread, a click that marks one read,
// "mark all as read", live arrivals and the next page on scroll. Driven by the in-memory provider.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/notification-center/pdx-notification-center.pdx';
import { createMemoryNotificationProvider, type MemoryNotificationProvider } from '../../src/notification-center/memory-provider';
import type { NotificationItem } from '../../src/notification-center/provider';
import { getToastQueue } from '../../src/toast/toast-service';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); await frame(); };

type Center = HTMLElement & Record<string, any>;

/** Nine in the morning `daysAgo` days before today, local time. */
function at(daysAgo: number, hour = 9): string {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
}

const ITEMS: NotificationItem[] = [
    { id: 'a', title: 'Ticket #12 assigned to you', time: at(0, 10), read: false, href: '#/tickets/12' },
    { id: 'b', title: 'Invoice paid', body: 'ACME paid 1,200.00', time: at(0, 9), read: false, tone: 'success' },
    { id: 'c', title: 'Backup finished', time: at(0, 8), read: true },
    { id: 'd', title: 'New comment on #9', time: at(1), read: false },
    { id: 'e', title: 'Weekly report ready', time: at(5), read: true },
];

async function mount(options: { pageSize?: number; attrs?: Record<string, string> } = {}): Promise<{ el: Center; provider: MemoryNotificationProvider }> {
    const provider = createMemoryNotificationProvider({ items: ITEMS, pageSize: options.pageSize });
    const el = document.createElement('pdx-notification-center') as Center;
    for (const [k, v] of Object.entries(options.attrs ?? {})) el.setAttribute(k, v);
    el.provider = provider;
    document.body.appendChild(el);
    await settle();
    return { el, provider };
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement;
const parts = (el: Element, name: string) => [...el.querySelectorAll(`[data-part="${name}"]`)] as HTMLElement[];
const titles = (el: Element) => parts(el, 'notification').map((a) => a.querySelector('[data-part="itemTitle"]')!.textContent!.trim());
const badgeText = (el: Element) => part(el, 'badge')?.textContent?.trim() ?? '';

async function open(el: Center): Promise<void> {
    part(el, 'bell').click();
    await settle();
}

describe('pdx-notification-center (#1700)', () => {
    beforeEach(() => { cleanup(); getToastQueue().clear(); });

    it('the bell counts the unread and says so in its name', async () => {
        const { el } = await mount();
        const bell = part(el, 'bell');
        expect(bell.getAttribute('aria-label')).toBe('Notifications, 3 unread');
        expect(bell.getAttribute('aria-haspopup')).toBe('dialog');
        expect(badgeText(el)).toBe('3');
    });

    it('opening lists the notifications newest first, grouped by day, in a feed', async () => {
        const { el } = await mount();
        await open(el);
        expect(part(el, 'bell').getAttribute('aria-expanded')).toBe('true');
        const feed = part(el, 'feed');
        expect(feed.getAttribute('role')).toBe('feed');
        expect(feed.getAttribute('aria-busy')).toBe('false');
        // A feed holds articles and nothing else: the day's name is a heading inside its first article.
        expect([...feed.children].map((c) => c.tagName)).toEqual(['ARTICLE', 'ARTICLE', 'ARTICLE', 'ARTICLE', 'ARTICLE']);
        expect(titles(el)).toEqual(['Ticket #12 assigned to you', 'Invoice paid', 'Backup finished', 'New comment on #9', 'Weekly report ready']);
        const days = parts(el, 'day').map((d) => d.textContent!.trim());
        expect(days.slice(0, 2)).toEqual(['Today', 'Yesterday']);
        expect(days).toHaveLength(3);
        const articles = parts(el, 'notification');
        expect(articles.every((a) => a.getAttribute('role') === 'article')).toBe(true);
        expect(articles.map((a) => a.getAttribute('aria-posinset'))).toEqual(['1', '2', '3', '4', '5']);
        expect(articles.filter((a) => a.hasAttribute('data-unread')).length).toBe(3);
    });

    it('a click on an unread notification marks it read, here and at the provider, and says which', async () => {
        const { el, provider } = await mount();
        const clicked: string[] = [];
        el.addEventListener('pdx-notification-click', (e) => clicked.push((e as CustomEvent<{ item: NotificationItem }>).detail.item.id));
        await open(el);
        (parts(el, 'notification')[1].querySelector('[data-part="itemAction"]') as HTMLElement).click();
        await settle();
        expect(clicked).toEqual(['b']);
        expect(provider.items.find((i) => i.id === 'b')!.read).toBe(true);
        expect(badgeText(el)).toBe('2');
        expect(part(el, 'bell').getAttribute('aria-label')).toBe('Notifications, 2 unread');
    });

    it('a notification with an href is a link to it', async () => {
        const { el } = await mount();
        await open(el);
        const action = parts(el, 'notification')[0].querySelector('[data-part="itemAction"]') as HTMLAnchorElement;
        expect(action.tagName).toBe('A');
        expect(action.getAttribute('href')).toBe('#/tickets/12');
    });

    it('"mark all as read" zeroes the badge and marks every one at the provider', async () => {
        const { el, provider } = await mount();
        await open(el);
        part(el, 'markAll').click();
        await settle();
        expect(provider.items.every((i) => i.read)).toBe(true);
        expect(badgeText(el)).toBe('');
        expect(part(el, 'bell').getAttribute('aria-label')).toBe('Notifications');
        expect(parts(el, 'notification').some((a) => a.hasAttribute('data-unread'))).toBe(false);
        expect((part(el, 'markAll') as HTMLButtonElement).disabled).toBe(true);
    });

    it('Unread shows only the unread ones, All shows them all again', async () => {
        const { el } = await mount();
        await open(el);
        part(el, 'filterUnread').click();
        await settle();
        expect(part(el, 'filterUnread').getAttribute('aria-pressed')).toBe('true');
        expect(titles(el)).toEqual(['Ticket #12 assigned to you', 'Invoice paid', 'New comment on #9']);
        part(el, 'filterAll').click();
        await settle();
        expect(titles(el)).toHaveLength(5);
    });

    it('an arrival counts in the badge, goes to the top, and is announced', async () => {
        const { el, provider } = await mount();
        await open(el);
        provider.push({ id: 'n', title: 'Server restarted', time: new Date().toISOString(), read: false, tone: 'warning' });
        await settle();
        expect(badgeText(el)).toBe('4');
        expect(titles(el)[0]).toBe('Server restarted');
        expect(part(el, 'live').textContent!.trim()).toBe('New notification: Server restarted');
        expect(getToastQueue().items().length, 'no toast without the toast attribute').toBe(0);
    });

    it('with toast, an arrival also shows a toast', async () => {
        const { provider } = await mount({ attrs: { toast: '' } });
        provider.push({ id: 'n', title: 'Server restarted', body: 'node-3', time: new Date().toISOString(), read: false });
        await settle();
        const shown = getToastQueue().items();
        expect(shown.map((t) => [t.title, t.message])).toEqual([['Server restarted', 'node-3']]);
    });

    it('scrolling to the end loads the next page, until there is none', async () => {
        const { el } = await mount({ pageSize: 2 });
        await open(el);
        expect(titles(el)).toHaveLength(2);
        const feed = part(el, 'feed');
        feed.dispatchEvent(new Event('scroll'));
        await settle();
        expect(titles(el)).toHaveLength(4);
        feed.dispatchEvent(new Event('scroll'));
        await settle();
        expect(titles(el)).toHaveLength(5);
        expect(parts(el, 'notification').map((a) => a.getAttribute('aria-setsize'))).toEqual(['5', '5', '5', '5', '5']);
    });

    it('with no notifications the panel says so, and the bell has no badge', async () => {
        const provider = createMemoryNotificationProvider();
        const el = document.createElement('pdx-notification-center') as Center;
        el.provider = provider;
        document.body.appendChild(el);
        await settle();
        expect(badgeText(el)).toBe('');
        await open(el);
        expect(part(el, 'empty').textContent!.trim()).toBe('No notifications');
    });

    it('a notification with an icon draws it before its text', async () => {
        const provider = createMemoryNotificationProvider({ items: [{ id: 'i', title: 'Deployed', time: at(0), read: false, icon: 'server' }] });
        const el = document.createElement('pdx-notification-center') as Center;
        el.provider = provider;
        document.body.appendChild(el);
        await settle();
        await open(el);
        const icon = parts(el, 'notification')[0].querySelector('[data-part="itemIcon"]');
        expect(icon?.tagName).toBe('PDX-ICON');
        expect((icon as HTMLElement & { name?: string })?.name).toBe('server');
        expect(icon?.getAttribute('aria-hidden')).toBe('true');
    });

    it('a new provider replaces the list and the count, and the old one is no longer heard', async () => {
        const { el, provider: first } = await mount();
        const second = createMemoryNotificationProvider({ items: [{ id: 'z', title: 'Only one', time: at(0), read: false }] });
        el.provider = second;
        await settle();
        expect(badgeText(el)).toBe('1');
        await open(el);
        expect(titles(el)).toEqual(['Only one']);
        first.push({ id: 'old', title: 'From the old one', time: new Date().toISOString(), read: false });
        await settle();
        expect(badgeText(el)).toBe('1');
        expect(titles(el)).toEqual(['Only one']);
    });

    it('removing an element stops listening for arrivals', async () => {
        const { el, provider } = await mount();
        const arrived: string[] = [];
        el.addEventListener('pdx-notification-arrive', (e) => arrived.push((e as CustomEvent<{ item: NotificationItem }>).detail.item.id));
        provider.push({ id: 'n1', title: 'Before', time: new Date().toISOString(), read: false });
        await settle();
        el.remove();
        await settle();
        provider.push({ id: 'n2', title: 'Late', time: new Date().toISOString(), read: false });
        await settle();
        expect(arrived).toEqual(['n1']);
    });
});
