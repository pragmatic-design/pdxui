/**
 * MANIFEST — pdx-notification-center (#1700)
 *
 * Derived from:
 *  - source: packages/ui/src/notification-center/pdx-notification-center.pdx
 *      <pdx-notification-center toast max>  (.provider set in script)
 *        <button data-part="bell" aria-label="Notifications, N unread">
 *          <pdx-icon name="bell"/> <span data-part="badge">N</span>
 *        </button>
 *        <span data-part="live" role="status" aria-live="polite"/>
 *        <pdx-popover data-part="popover" :anchor="bell">          ← a drawer under md
 *          <pdx-notification-center-panel data-part="panel">       ← notification-center-panel.pdx
 *            <div data-part="head"><h2 data-part="heading"/><button data-part="markAll"/></div>
 *            <div data-part="filters"><button data-part="filterAll"/><button data-part="filterUnread"/></div>
 *            <div data-part="feed" role="feed"><h3 data-part="day"/><article data-part="notification">…</article></div>
 *  - CSS: packages/design/src/components/notification-center.css (the panel is popover.css's / drawer.css's)
 *
 * The notifications come from a provider. A scenario page has no module to import one from, so each
 * scenario's setup gives the element a small one in place, with fixed times today and yesterday: a
 * day older than that would be named by its date and change the picture every day.
 */
import type { ComponentManifest } from './_types';

const NC = 'section:not([hidden]) [data-test="nc"]';
const BELL = `${NC} [data-part="bell"]`;
const FLOAT = `${NC} .pdx-popover-float`;

/** Give the scenario's element a provider of four notifications, three unread, and wait for the first page. */
const PROVIDER = `
    const at = (daysAgo, hour) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
    let items = [
        { id: 'a', title: 'Ticket #12 assigned to you', body: 'Printer on floor 3 is offline', time: at(0, 10), read: false, href: '#ticket-12' },
        { id: 'b', title: 'Invoice paid', body: 'ACME paid 1,200.00', time: at(0, 9), read: false, tone: 'success' },
        { id: 'c', title: 'Backup finished', time: at(0, 8), read: true },
        { id: 'd', title: 'New comment on #9', time: at(1, 16), read: false, tone: 'warning' },
    ];
    const el = document.querySelector('${NC}');
    el.provider = {
        async list() { return { items: items.map((i) => ({ ...i })) }; },
        async markRead(ids) { items = items.map((i) => (ids.includes(i.id) ? { ...i, read: true } : i)); },
        async markAllRead() { items = items.map((i) => ({ ...i, read: true })); },
    };
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`;

export const notificationCenter: ComponentManifest = {
    name: 'notification-center',
    tag: 'pdx-notification-center',
    tier: '2A',
    status: 'wip',
    imports: ['@pdxui/ui/notification-center'],

    scenarios: [
        {
            // The bell at the end of a bar, as an app header has it: the panel opens below it, toward the start.
            id: 'notification-center-bell',
            title: 'Notification center — the bell with its unread count',
            html: `
                <div style="display: flex; justify-content: flex-end; padding: 8px 8px 640px 8px; max-width: 640px;">
                    <pdx-notification-center data-test="nc"></pdx-notification-center>
                </div>`,
            setup: PROVIDER,
        },
        {
            // Open in the picture: the visual runner never clicks (see popover.manifest.ts).
            id: 'notification-center-open',
            title: 'Notification center — open',
            html: `
                <div style="display: flex; justify-content: flex-end; padding: 8px 8px 640px 8px; max-width: 640px;">
                    <pdx-notification-center data-test="nc"></pdx-notification-center>
                </div>`,
            setup: `${PROVIDER}
    el.open = true;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
    ],

    contracts: {
        scenarios: {
            'notification-center-bell': {
                standalone: [
                    { selector: BELL, description: 'the bell is a touch target: at least 24px square', width: { op: '>=', value: 24 }, height: { op: '>=', value: 24 } },
                ],
                composition: [
                    {
                        description: 'the unread badge sits on the bell\'s top end corner',
                        parent: BELL,
                        children: { badge: `${NC} [data-part="badge"]` },
                        relations: [
                            { description: 'badge at the bell\'s end edge', left: 'badge.right', op: '==', right: 'parent.right', tolerance: 1 },
                            { description: 'badge at the bell\'s top edge', left: 'badge.top', op: '==', right: 'parent.top', tolerance: 1 },
                            { description: 'badge smaller than the bell', left: 'badge.height', op: '<', right: 'parent.height' },
                        ],
                    },
                ],
                positioning: [
                    {
                        description: 'the panel opens below the bell after a click, at the float gap, inside the viewport',
                        trigger: { selector: BELL, action: 'click' },
                        floating: FLOAT,
                        placement: 'bottom',
                        gap: { op: '==', value: 4, tolerance: 1 },
                        withinViewport: true,
                        tolerance: 6,
                    },
                ],
            },
            'notification-center-open': {
                composition: [
                    {
                        description: 'the feed lists the notifications one under the other, inside the panel',
                        parent: FLOAT,
                        children: {
                            first: `${NC} [data-part="notification"]:nth-of-type(1)`,
                            markAll: `${NC} [data-part="markAll"]`,
                            feed: `${NC} [data-part="feed"]`,
                        },
                        relations: [
                            { description: 'mark all inside (right)', left: 'markAll.right', op: '<=', right: 'parent.right', tolerance: 1 },
                            { description: 'feed inside (left)', left: 'feed.left', op: '>=', right: 'parent.left', tolerance: 1 },
                            { description: 'feed inside (right)', left: 'feed.right', op: '<=', right: 'parent.right', tolerance: 1 },
                            { description: 'the header above the feed', left: 'markAll.bottom', op: '<=', right: 'feed.top', tolerance: 1 },
                            { description: 'the first notification inside the feed', left: 'first.top', op: '>=', right: 'feed.top', tolerance: 1 },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['notification-center-bell', 'notification-center-open'],
    },

    isolation: {
        scenario: 'notification-center-bell',
        targets: [{ selector: BELL, tolerancePx: 10 }],
    },

    // Tab reaches the bell; Enter opens the panel with focus on its first control, "mark all as read";
    // Escape closes it and gives the focus back to the bell.
    keyboard: {
        scenario: 'notification-center-bell',
        steps: [
            { key: 'Tab', expectFocus: BELL },
            { key: 'Enter', expectFocus: `${NC} [data-part="markAll"]` },
            { key: 'Escape', expectFocus: BELL },
        ],
    },

    visual: {
        scenarios: ['notification-center-bell', 'notification-center-open'],
    },
};

export default notificationCenter;
