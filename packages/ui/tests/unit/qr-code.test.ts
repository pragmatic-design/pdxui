import { afterEach, expect, it } from 'vitest';
import { tick, cleanup } from './helpers';
import '../../src/qr-code/pdx-qr-code.pdx';

afterEach(cleanup);

async function mount(value: string) {
    const host = Object.assign(document.createElement('pdx-qr-code'), { value, label: '', level: 'M', size: 192, moduleWidth: 0.5 });
    document.body.append(host);
    await tick(8);
    return host;
}

it('keeps the quiet zone, prints at module scale and exposes a name independent of the content', async () => {
    const host = await mount('booking');
    const svg = host.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('QR code');
    expect(svg.getAttribute('style')).toContain('14.5mm');
    expect(svg.querySelector('path')?.getAttribute('transform')).toBe('translate(4 4.5)');
    const initial = svg.querySelector('path')!.getAttribute('d');
    host.size = 276;
    host.moduleWidth = 0.4;
    host.label = 'Check in';
    await tick(5);
    expect(svg.getAttribute('width')).toBe('276');
    expect(svg.getAttribute('style')).toContain('11.6mm');
    expect(svg.getAttribute('aria-label')).toBe('Check in');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(initial);
    host.level = 'H';
    await tick(5);
    expect(svg.querySelector('path')?.getAttribute('d')).not.toBe(initial);
});

it('treats text as data and replaces an invalid or cleared value instead of keeping a stale code', async () => {
    const host = await mount('<a href="x">👋</a>');
    expect(host.querySelector('svg path')).not.toBeNull();
    expect(host.querySelector('a')).toBeNull();
    expect(host.querySelector('svg')!.outerHTML).not.toContain('👋');
    host.value = 'z'.repeat(2400);
    await tick(4);
    expect(host.querySelector('svg')).toBeNull();
    expect(host.querySelector('[role=status]')?.textContent).toContain('Cannot encode');
    host.level = 'L';
    await tick(4);
    expect(host.querySelector('path')).not.toBeNull();
    host.value = '';
    await tick(4);
    expect(host.querySelector('svg,[role=status]')).toBeNull();
});
