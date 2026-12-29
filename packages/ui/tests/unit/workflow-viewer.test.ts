import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDataSource, type DataSource } from '@pdxui/core';
import { cleanup } from './helpers';
import type { WorkflowEvent } from '../../src/diagram/workflow';
import type { DiagramDocument } from '../../src/diagram/document';
import '../../src/workflow/pdx-workflow.pdx';

const graph: DiagramDocument = {
    version: 1,
    nodes: ['Draft', 'Review', 'Done', 'Returned'].map((id, i) => ({
        id, label: id, x: i * 120, y: 0, width: 90, height: 40,
    })),
    links: [
        { id: 'submit', from: 'Draft', to: 'Review' },
        { id: 'accept', from: 'Review', to: 'Done', label: 'Accept' },
        { id: 'return', from: 'Review', to: 'Returned', label: 'Return' },
    ],
};
const submitted = { id: '1', via: 'submit' };
const accepted = { id: '2', via: 'accept' };
const rejected = { id: '2', via: 'return' };
function viewer(events: WorkflowEvent[], source: DataSource<WorkflowEvent> | null = null) {
    return Object.assign(document.createElement('pdx-workflow'), {
        graph, events, source, position: -1, selected: '',
    });
}

describe('workflow viewer', () => {
    afterEach(cleanup);

    it('updates only affected marks, preserves the camera and can pause a live trace', async () => {
        const el = viewer([submitted]);
        document.body.append(el);
        const active = () => el.querySelector('[aria-current="step"]')?.getAttribute('data-node');
        await vi.waitFor(() => expect(active()).toBe('Review'));
        const svg = el.querySelector('svg')!;
        svg.setAttribute('viewBox', '0 0 90 40');
        const origin = svg.querySelector('[data-node="Draft"]')!;
        const changed = vi.fn();
        const observer = new MutationObserver(changed);
        observer.observe(origin, { attributes: true });
        el.events = [submitted, accepted];
        await vi.waitFor(() => expect(active()).toBe('Done'));
        expect(svg.querySelector('[data-link="accept"]')?.hasAttribute('data-taken')).toBe(true);
        expect(el.querySelector('svg')).toBe(svg);
        expect(svg.getAttribute('viewBox')).toBe('0 0 90 40');
        expect(observer.takeRecords()).toHaveLength(0);
        expect(changed).not.toHaveBeenCalled();
        observer.disconnect();
        el.position = 1;
        await vi.waitFor(() => expect(active()).toBe('Review'));
        el.events = [submitted, rejected];
        el.position = -1;
        await vi.waitFor(() => expect(active()).toBe('Returned'));
        expect(svg.querySelector('[data-link="accept"]')?.hasAttribute('data-taken')).toBe(false);
        expect(svg.querySelector('[data-link="return"]')?.hasAttribute('data-taken')).toBe(true);
        origin.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await vi.waitFor(() => expect(el.selected).toBe('Draft'));
        expect(active()).toBe('Returned');
    });

    it('reads a complete local source first and releases subscriptions when replaced or removed', async () => {
        const source = createDataSource<WorkflowEvent>({ data: [submitted], pageSize: 1 });
        const el = viewer([], source);
        const other = viewer([], source);
        document.body.append(el, other);
        const active = (node: HTMLElement) => node.querySelector('[aria-current="step"]')?.textContent;
        await vi.waitFor(() => expect(active(el)).toBe('Review'));
        el.source = null;
        source.add(accepted);
        await vi.waitFor(() => expect(active(other)).toBe('Done'));
        expect(active(el)).toBe('Draft');
        other.remove();
        source.patch('2', { via: 'return' });
        expect(source.getById('2')?.via).toBe('return');
        expect(active(el)).toBe('Draft');
        source.dispose();
    });

    it('reports the same bad event once until the history recovers', async () => {
        const el = viewer([accepted]);
        const errors = vi.fn();
        el.addEventListener('pdx-error', errors);
        document.body.append(el);
        await vi.waitFor(() => expect(errors).toHaveBeenCalledTimes(1));
        el.events = [accepted, submitted];
        await new Promise(requestAnimationFrame);
        expect(errors).toHaveBeenCalledTimes(1);
        el.events = [submitted];
        await vi.waitFor(() => expect(el.querySelector('[role=alert]')).toBeNull());
        el.events = [accepted];
        await vi.waitFor(() => expect(errors).toHaveBeenCalledTimes(2));
    });

    it('rejects invalid histories and definitions and restores a corrected run', async () => {
        const el = viewer([accepted]);
        const errors = vi.fn();
        el.addEventListener('pdx-error', errors);
        document.body.append(el);
        await vi.waitFor(() => expect(el.querySelector('[role="alert"]')).toBeTruthy());
        expect(errors.mock.calls[0][0].detail.error.index).toBe(0);
        el.events = [submitted, { id: '2', type: 'fail', note: '<script>bad</script>' }];
        await vi.waitFor(() => expect(el.textContent).toContain('<script>bad</script>'));
        expect(el.querySelector('script')).toBeNull();
        expect(el.querySelector('[role="alert"]')).toBeNull();
        el.graph = { ...graph, links: [] };
        await vi.waitFor(() => expect(el.querySelector('[role="alert"]')).toBeTruthy());
        expect(el.querySelector('svg')).toBeNull();
        el.graph = graph;
        await vi.waitFor(() => expect(el.querySelector('[aria-current="step"]')?.textContent).toBe('Review'));
    });

    it('never presents a partial remote run as the initial or final state and can retry a read', async () => {
        let offline = true;
        const read = vi.fn(async ({ page }: { page: number }) => {
            if (offline) throw new Error('Offline');
            return { data: [page === 1 ? submitted : accepted], total: 2 };
        });
        const source = createDataSource<WorkflowEvent>({ pageSize: 1, transport: { read } });
        const el = viewer([submitted, rejected], source);
        document.body.append(el);
        await vi.waitFor(() => expect(el.querySelector('[role="alert"] button')).toBeTruthy());
        offline = false;
        el.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
        await vi.waitFor(() => expect(el.textContent).toContain('complete run'));
        expect(el.querySelector('[data-part="status"]')).toBeNull();
        expect(read).toHaveBeenCalledTimes(2);
        await source.loadMore();
        await vi.waitFor(() => expect(el.querySelector('[data-part="status"]')?.textContent).toContain('Done'));
        expect(read).toHaveBeenCalledTimes(3);
        source.dispose();
    });
});
