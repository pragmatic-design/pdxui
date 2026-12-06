// pdx-meter (#1679): a level within a known range — disk space, a quota, a score — announced as a
// meter, not as a task in progress. The region the value is in, relative to `optimum`, picks the
// fill's colour as the HTML <meter> does; `segments` draws several parts of one whole with a legend.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/meter/pdx-meter.pdx';
import { meterRegion } from '../../src/meter/meter-math';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); };

async function mount(attrs: Record<string, string>, props: Record<string, unknown> = {}): Promise<HTMLElement & Record<string, any>> {
    const el = document.createElement('pdx-meter') as HTMLElement & Record<string, any>;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    for (const [k, v] of Object.entries(props)) el[k] = v;
    el.setAttribute('lang', 'en');
    document.body.appendChild(el);
    await settle();
    return el;
}

const meter = (el: Element) => el.querySelector('[role="meter"]') as HTMLElement;
const fill = (el: Element) => el.querySelector('[data-part="fill"]') as HTMLElement;

describe('pdx-meter (#1679)', () => {
    beforeEach(cleanup);

    it('is a meter, not a progressbar, with its value in its own range', async () => {
        const el = await mount({ value: '72', label: 'Disk used' });
        const m = meter(el);
        expect(m).not.toBeNull();
        expect(el.querySelector('[role="progressbar"]')).toBeNull();
        expect(m.getAttribute('aria-valuenow')).toBe('72');
        expect(m.getAttribute('aria-valuemin')).toBe('0');
        expect(m.getAttribute('aria-valuemax')).toBe('100');
        expect(m.getAttribute('aria-valuetext')).toBe('72');
        expect(document.getElementById(m.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('Disk used');
    });

    it('fills (value − min) / (max − min) of the track, clamped', async () => {
        const el = await mount({ value: '30', min: '10', max: '50' });
        expect(fill(el).style.width).toBe('50%');
        el.value = 80;
        await settle();
        expect(fill(el).style.width).toBe('100%');
        expect(meter(el).getAttribute('aria-valuenow')).toBe('50');
    });

    it('value-text replaces the number for assistive technology, and the number is formatted', async () => {
        const el = await mount({ value: '1234.5', max: '5000', 'value-text': '1.2 GB of 5 GB' });
        expect(meter(el).getAttribute('aria-valuetext')).toBe('1.2 GB of 5 GB');
        el.valueText = '';
        await settle();
        expect(meter(el).getAttribute('aria-valuetext')).toBe('1,234.5');
    });

    it('with optimum high, a value under low is danger, between is warning, over high is success', async () => {
        const el = await mount({ value: '10', low: '30', high: '70', optimum: '90' });
        expect(fill(el).dataset.region).toBe('danger');
        el.value = 50;
        await settle();
        expect(fill(el).dataset.region).toBe('warning');
        el.value = 85;
        await settle();
        expect(fill(el).dataset.region).toBe('success');
    });

    it('with no thresholds the fill is the default colour, not a judgement', async () => {
        const el = await mount({ value: '40' });
        expect(fill(el).dataset.region).toBe('default');
    });

    it('show-value shows the formatted value', async () => {
        const el = await mount({ value: '2500', max: '10000', 'show-value': '' });
        expect((el.querySelector('[data-part="value"]') as HTMLElement).textContent).toBe('2,500');
    });

    it('segments draw the parts of one whole, with a legend, and sum to the value', async () => {
        const el = await mount({ label: 'Storage' }, {
            segments: [
                { value: 30, label: 'Apps' },
                { value: 20, label: 'Photos', color: 'rebeccapurple' },
                { value: 10, label: 'Mail' },
            ],
        });
        const parts = [...el.querySelectorAll('[data-part="segment"]')] as HTMLElement[];
        expect(parts.map((p) => p.style.width)).toEqual(['30%', '20%', '10%']);
        expect(parts[1].style.background).toBe('rebeccapurple');
        expect(fill(el)).toBeNull();
        const m = meter(el);
        expect(m.getAttribute('aria-valuenow')).toBe('60');
        expect(m.getAttribute('aria-valuetext')).toBe('Apps 30, Photos 20, Mail 10');
        const legend = [...el.querySelectorAll('[data-part="legend"] li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim());
        expect(legend).toEqual(['Apps 30', 'Photos 20', 'Mail 10']);
    });
});

describe('meterRegion — the HTML <meter> algorithm', () => {
    const r = (value: number, low?: number, high?: number, optimum?: number) =>
        meterRegion(value, 0, 100, low ?? null, high ?? null, optimum ?? null);

    it('optimum in the low region: low is good, the middle is fair, high is poor', () => {
        expect(r(10, 30, 70, 10)).toBe('success');
        expect(r(50, 30, 70, 10)).toBe('warning');
        expect(r(90, 30, 70, 10)).toBe('danger');
    });

    it('optimum in the middle: the middle is good, either side is fair', () => {
        expect(r(50, 30, 70, 50)).toBe('success');
        expect(r(10, 30, 70, 50)).toBe('warning');
        expect(r(90, 30, 70, 50)).toBe('warning');
    });

    it('no low, high or optimum: no judgement', () => {
        expect(r(50)).toBe('default');
    });
});
