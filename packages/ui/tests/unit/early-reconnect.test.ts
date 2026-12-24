import { beforeEach, it, expect } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/wizard/pdx-wizard.pdx';
import '../../src/splitter/pdx-splitter.pdx';

import '../../src/calendar/pdx-calendar.pdx';
import '../../src/row/pdx-row.pdx';
import '../../src/sidebar/pdx-sidebar.pdx';
import '../../src/masonry/pdx-masonry.pdx';
import '../../src/form-field/pdx-form-field.pdx';
import '../../src/toolbar/pdx-toolbar.pdx';
import '../../src/aspect-ratio/pdx-aspect-ratio.pdx';
import '../../src/pagination/pdx-pagination.pdx';
import '../../src/field-list/pdx-field-list.pdx';
import '../../src/breadcrumb/pdx-breadcrumb.pdx';

beforeEach(cleanup);

it.each([
    ['wizard', '[data-step-btn]', 2],
    ['splitter', '[role="separator"]', 1],
] as const)('builds one %s after removal before the first frame', async (tag, selector, expected) => {
    const el = document.createElement('pdx-' + tag);
    el.innerHTML = '<div data-wizard-step data-label="A">A</div><div data-wizard-step data-label="B">B</div>';
    for (let i = 0; i < 3; i++) {
        document.body.append(el);
        el.remove();
        await tick();
    }
    document.body.append(el);
    await tick(50);
    expect(el.querySelectorAll(selector)).toHaveLength(expected);
});

it.each(['calendar', 'row', 'sidebar', 'masonry', 'toolbar', 'aspect-ratio', 'pagination'])(
    'does not initialize %s in a detached tree', async tag => {
        const el = document.createElement('pdx-' + tag);
        document.body.append(el);
        el.remove();
        await Promise.resolve();
        const before = el.outerHTML;
        await tick(50);
        expect(el.outerHTML === before).toBe(true);
    },
);

it('applies known sidebar and breadcrumb content before the next frame', async () => {
    const rail = Object.assign(document.createElement('pdx-sidebar'), { width: 288 });
    const crumbs = Object.assign(document.createElement('pdx-breadcrumb'), {
        items: [{ key: 'tickets', label: 'Tickets' }],
    });
    document.body.append(rail, crumbs);
    await Promise.resolve();
    expect(rail.style.width).toBe('288px');
    expect(crumbs.textContent).toContain('Tickets');
});
