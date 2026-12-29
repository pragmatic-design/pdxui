import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/splitter/pdx-splitter.pdx';

type Splitter = HTMLElement & {
    panes: object[];
    getSizes(): number[];
    setSizes(sizes: number[]): void;
    resetSizes(): void;
};

async function split() {
    const host = document.createElement('pdx-splitter') as Splitter;
    host.innerHTML = '<div>One</div><div>Two</div><div>Three</div>';
    host.panes = [
        { min: 0, max: 60, defaultSize: 30, collapsible: true },
        { min: 15, max: 80, defaultSize: 40 },
        { min: 10, defaultSize: 30 },
    ];
    document.body.appendChild(host);
    await tick(25);
    return host;
}

const handles = (host: Splitter) => [...host.querySelectorAll<HTMLElement>('[role=separator]')];
const values = (host: Splitter) => handles(host).map(el => el.getAttribute('aria-valuenow'));

describe('splitter resize invariants', () => {
    beforeEach(cleanup);

    it('collapse and restore transfer the exact user size between adjacent panes', async () => {
        const host = await split();
        const [handle] = handles(host);
        host.setSizes([37, 33, 30]);
        handle.dispatchEvent(new MouseEvent('dblclick'));
        expect(host.getSizes()).toEqual([0, 70, 30]);
        expect(values(host)).toEqual(['0', '70']);
        handle.dispatchEvent(new MouseEvent('dblclick'));
        expect(host.getSizes()).toEqual([37, 33, 30]);
        expect(values(host)).toEqual(['37', '33']);
    });

    it('keyboard limits account for both panes, even with a partial step left', async () => {
        const host = await split();
        const [handle] = handles(host);
        host.setSizes([54, 16, 30]);
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        expect(host.getSizes()).toEqual([55, 15, 30]);
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
        expect(host.getSizes()).toEqual([55, 15, 30]);
        expect(values(host)).toEqual(['55', '15']);
    });

    it('reset and reconfiguration leave one handle per gap', async () => {
        const host = await split();
        host.resetSizes();
        expect(handles(host)).toHaveLength(2);
        host.panes = [{ defaultSize: 20 }, {}, {}];
        await tick(25);
        expect(handles(host)).toHaveLength(2);
        expect(values(host)).toEqual(['20', '40']);
    });
});
